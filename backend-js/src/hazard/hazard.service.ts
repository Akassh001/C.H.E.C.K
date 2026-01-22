
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { pipeline, env } from '@xenova/transformers';

// Configure transformers to use local cache
env.cacheDir = './models/xenova_cache';
env.allowLocalModels = false; // Allow downloading from HF if not present, or set true if offline
env.useBrowserCache = false;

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
export class HazardService implements OnModuleInit {
  private logger = new Logger(HazardService.name);
  private classifier: any = null;
  private isModelLoading = false;

  // KEYWORDS for Instant Heuristics (< 5ms)
  private readonly PANIC_WORDS = new Set([
    'urgent', 'withdraw', 'collapse', 'run', 'stolen', 'hacked',
    'attack', 'doom', 'crisis', 'emergency', 'alert', 'fail'
  ]);

  private readonly SCAM_WORDS = new Set([
    'click here', 'prize', 'winner', 'free', 'giveaway',
    'password', 'verify', 'account suspended'
  ]);

  async onModuleInit() {
    this.logger.log('Initializing Hazard Prevention Core...');
    // Lazy load the model in background to not block startup
    this.loadModel();
  }

  private async loadModel() {
    try {
      if (this.isModelLoading) return;
      this.isModelLoading = true;
      this.logger.log('Loading Neural Engines (DistilBERT)...');

      // Using a zero-shot classification pipeline or specific sentiment model
      // 'Xenova/distilbert-base-uncased-finetuned-sst-2-english' is good for general negative/positive
      // For more complex, we might want 'Xenova/bart-large-mnli' (Zero Shot) but it's heavy.
      // Let's stick to a robust sentiment/toxicity detector approximation for now or use a dedicated one.

      this.classifier = await pipeline('text-classification', 'Xenova/distilbert-base-uncased-finetuned-sst-2-english');

      this.logger.log('Neural Engines Online. Deep Scan Ready.');
    } catch (e) {
      this.logger.error('Failed to load Neural Engines:', e);
    } finally {
      this.isModelLoading = false;
    }
  }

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

    if (!this.classifier) {
      this.logger.warn('Deep Scan Skipped: Model not loaded yet.');
      return base;
    }

    try {
      this.logger.debug(`Running Deep Scan on: "${text.substring(0, 50)}..."`);

      // TIMEOUT WRAPPER: Force return after 3000ms if model hangs
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Model Inference Timeout')), 3000)
      );

      const inferencePromise = this.classifier(text);

      const output: any = await Promise.race([inferencePromise, timeoutPromise]);

      this.logger.debug(`Deep Model Raw Output: ${JSON.stringify(output)}`);

      const result = output[0];

      // Refine logic based on Sentiment
      if (result && result.label === 'NEGATIVE' && result.score > 0.9) {
        if (base.grade === 'SAFE') {
          base.grade = 'SUSPICIOUS'; // Upgrade Warning
          base.summary = 'Hidden negative sentiment detected by Neural Core.';

          // SAFETY CHECK: Only update confidence if score is a valid number
          if (typeof result.score === 'number' && !isNaN(result.score)) {
            base.confidence = result.score;
          }
        }
        base.psych_vector.fear += 30;
        base.psych_vector.anger += 20;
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
