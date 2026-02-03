
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { pipeline, env } from '@xenova/transformers';

import * as path from 'path';

// Configure transformers to use local cache
// We point to the 'models/custom' folder in the root of the backend-js project
env.localModelPath = path.resolve(process.cwd(), 'models/custom');
env.allowLocalModels = true;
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

  async onModuleInit() {
    this.logger.log('Initializing Hazard Prevention Core...');
    // Lazy load the model in background to not block startup
    this.loadModel();
  }

  private async loadModel() {
    try {
      if (this.isModelLoading) return;
      this.isModelLoading = true;

      const fs = require('fs');
      const modelPath = path.join(env.localModelPath, 'threat_agent');

      // Check if local model exists
      if (!fs.existsSync(modelPath) || !fs.existsSync(path.join(modelPath, 'config.json'))) {
        this.logger.debug('Neural Engines not found. Operating in Heuristic-Only Mode.');
        this.logger.debug('To enable Deep Scan: Train and place models in models/custom/threat_agent/');
        return;
      }

      this.logger.log(`Loading Neural Engines from: ${env.localModelPath}`);

      // Using custom trained 'threat_agent' model
      this.classifier = await pipeline('text-classification', 'threat_agent', {
        quantized: false, // Loading the raw ONNX model we prepared
        local_files_only: true // Prevent fallback to HuggingFace download
      });

      this.logger.log('✓ Neural Engines Online. Threat Agent Loaded.');
    } catch (e) {
      this.logger.error('Failed to load Neural Engines:', e.message);
      this.logger.warn('Continuing with Heuristic-Only Mode.');
      this.classifier = null;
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

      // Refine logic based on Model Output
      // Custom Threat Model: LABEL_1 = Toxic/Threat, LABEL_0 = Safe
      if (result) {
        const isThreat = result.label === 'LABEL_1';
        const score = result.score;
        this.logger.debug(`Model Verdict: ${result.label} (${score})`);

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
        } else if (!isThreat && score > 0.9) {
          // High confidence SAFE
          if (base.grade !== 'SAFE') {
            // Downgrade panic if model says it's super safe (e.g. false positive keywords)
            base.grade = 'SAFE';
            base.summary = 'Neural Core overrode initial heuristic alert (False Positive).';
            base.confidence = score;
          }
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
