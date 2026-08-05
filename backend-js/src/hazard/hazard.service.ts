
import { Injectable, Logger } from '@nestjs/common';
import { OnnxService } from '../services/onnx.service';

export interface HazardResult {
  grade: 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';
  confidence: number; // 0.0 - 1.0
  summary: string;
  viral_prediction: number[]; // 48-hour activity curve
  psych_vector: {
    fear: number;
    urgency: number;
    anger: number;
    manipulation: number;
  };
}

@Injectable()
export class HazardService {
  private logger = new Logger(HazardService.name);

  constructor(private readonly onnxService: OnnxService) { }

  // KEYWORDS for Instant Heuristics (< 5ms)
  private readonly PANIC_WORDS = new Set([
    'urgent', 'withdraw', 'collapse', 'run', 'stolen', 'hacked',
    'attack', 'doom', 'crisis', 'emergency', 'alert', 'fail',
    'breach', 'exposed', 'leaked', 'infected', 'ransom', 'seized',
    'terminate', 'suspension', 'immediate', 'danger', 'critical'
  ]);

  private readonly SCAM_WORDS = new Set([
    'click here', 'prize', 'winner', 'free', 'giveaway',
    'password', 'verify', 'account suspended', 'limited time',
    'claim now', 'exclusive offer', 'bank details', 'ssn',
    'credit card', 'gift card', 'lottery', 'inheritance'
  ]);

  /**
   * TIER 1: INSTANT SCAN (< 10ms)
   * Uses regex and heuristics for immediate feedback.
   */
  assessInstant(text: string): HazardResult {
    const lower = text.toLowerCase();
    // FIX: Split by non-word characters to handle "urgent:" or "alert!" correctly
    const words = lower.split(/[^a-z0-9]+/);

    let panicScore = 0;
    let scamScore = 0;

    words.forEach(w => {
      if (this.PANIC_WORDS.has(w)) panicScore += 15;
      if (this.SCAM_WORDS.has(w)) scamScore += 20;
    });

    if (text === text.toUpperCase() && text.length > 20) panicScore += 20; // ALL CAPS RAGE

    // Baseline Viral Prediction (Generic Sigmoid)
    const viralCurve = Array(48).fill(0).map((_, i) => Math.min(100, Math.floor(Math.random() * 20 + i * 1.5)));

    // Decision Logic
    if (panicScore > 40 || scamScore > 40) {
      return {
        grade: 'CRITICAL',
        confidence: 0.85,
        summary: 'High-intensity panic/scam markers detected.',
        viral_prediction: viralCurve.map(x => x * 1.5), // Multiplier for spread
        psych_vector: {
          fear: Math.min(100, panicScore * 2),
          urgency: Math.min(100, panicScore + scamScore),
          anger: text === text.toUpperCase() ? 80 : 20,
          manipulation: Math.min(100, scamScore * 2)
        }
      };
    }

    if (panicScore > 10 || scamScore > 10) {
      return {
        grade: 'SUSPICIOUS',
        confidence: 0.60,
        summary: 'Potentially misleading content detected.',
        viral_prediction: viralCurve,
        psych_vector: {
          fear: panicScore * 2,
          urgency: panicScore + scamScore,
          anger: 10,
          manipulation: scamScore * 1.5
        }
      };
    }

    return {
      grade: 'SAFE',
      confidence: 0.90,
      summary: 'No immediate threats detected.',
      viral_prediction: viralCurve.map(x => x * 0.1),
      psych_vector: { fear: 0, urgency: 0, anger: 0, manipulation: 0 }
    };
  }

  /**
   * TIER 2: DEEP SCAN (Async, ~500ms - 2s)
   * Uses Transformer model to refine the result.
   */
  async assessDeep(text: string): Promise<HazardResult> {
    // Start with heuristic baseline
    const base = this.assessInstant(text);
    this.logger.debug(`Instant Analysis Result: ${JSON.stringify(base)}`);

    const threatSession = this.onnxService.threatSession;
    if (!threatSession) {
      this.logger.warn('Deep Scan Skipped: Threat Agent model not loaded.');
      return base;
    }

    try {
      this.logger.debug(`Running Deep Scan on: "${text.substring(0, 50)}..."`);

      // TIMEOUT WRAPPER: Force return after 3000ms if model hangs
      const timeoutPromise = new Promise<number>((_, reject) =>
        setTimeout(() => reject(new Error('Model Inference Timeout')), 3000)
      );

      // score = calibrated probability that text is a threat (0-1)
      const score = await Promise.race([
        this.onnxService.runInference(threatSession, text, 'threat'),
        timeoutPromise,
      ]);

      this.logger.debug(`Deep Model Threat Score: ${score}`);

      const isThreat = score > 0.5;

      if (isThreat && score > 0.8) {
        base.grade = 'CRITICAL';
        base.summary = 'Neural Core detected high-confidence threat pattern.';
        base.confidence = score;
        base.psych_vector.fear = 90;
        base.psych_vector.urgency = 90;
        base.psych_vector.anger = 70;
      } else if (isThreat && score > 0.5) {
        base.grade = 'SUSPICIOUS';
        base.summary = 'Neural Core detected potential threat signature.';
        base.confidence = score;
        base.psych_vector.fear += 40;
        base.psych_vector.urgency += 30;
      } else if (!isThreat && score < 0.1) {
        // High confidence SAFE
        if (base.grade !== 'SAFE') {
          // Downgrade panic if model says it's super safe (e.g. false positive keywords)
          base.grade = 'SAFE';
          base.summary = 'Neural Core overrode initial heuristic alert (False Positive).';
          base.confidence = 1 - score;
        }
      }

      this.logger.log(`Final Assessment: Grade=${base.grade}, Conf=${base.confidence}`);
      return base;
    } catch (e) {
      this.logger.error(`Deep Scan Error/Timeout: ${e.message}`);
      // Fallback to base result on error
      return base;
    }
  }
}
