import { Injectable, OnModuleInit } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as path from 'path';
import * as fs from 'fs';
import { AutoTokenizer, env } from '@xenova/transformers';

/**
 * LLM Detector Service
 * Detects AI/LLM-generated text using a custom-trained DeBERTa model.
 */
@Injectable()
export class LLMDetectorService implements OnModuleInit {
  private session: ort.InferenceSession | null = null;
  private tokenizer: any = null;
  private isReady = false;

  // Calibrated class index: 0 or 1 for AI class (determined at startup)
  private aiClassIndex = 0;
  private isCalibrated = false;

  // Model paths
  private readonly MODEL_PATH = path.join(process.cwd(), '../onnx_models', 'llm_detector.onnx');
  private readonly TOKENIZER_DIR = 'llm_detector_tokenizer';

  // LLM-specific patterns for heuristic fallback
  private readonly LLM_PATTERNS = [
    // Self-referential
    { pattern: /as an ai/i, weight: 0.4 },
    { pattern: /as a language model/i, weight: 0.4 },
    { pattern: /i cannot (verify|confirm|access)/i, weight: 0.3 },
    { pattern: /i don't have (access|the ability)/i, weight: 0.3 },
    { pattern: /my (knowledge|training) (cutoff|data)/i, weight: 0.35 },

    // Hedging phrases
    { pattern: /it's important to note/i, weight: 0.25 },
    { pattern: /it's worth mentioning/i, weight: 0.25 },
    { pattern: /generally speaking/i, weight: 0.2 },
    { pattern: /in many cases/i, weight: 0.15 },
    { pattern: /while (this|it|i) (may|cannot|could)/i, weight: 0.2 },

    // Structure markers
    { pattern: /firstly|secondly|thirdly|finally/i, weight: 0.15 },
    { pattern: /in conclusion|to summarize|in summary/i, weight: 0.15 },
    { pattern: /furthermore|moreover|additionally/i, weight: 0.2 },
    { pattern: /let me (explain|help|clarify)/i, weight: 0.2 },

    // Overly formal
    { pattern: /i'd be happy to/i, weight: 0.2 },
    { pattern: /i hope this helps/i, weight: 0.25 },
    { pattern: /please (let me know|feel free)/i, weight: 0.15 },

    // List patterns
    { pattern: /here are (some|several|a few)/i, weight: 0.2 },
    { pattern: /there are (several|many|multiple) (ways|options|factors)/i, weight: 0.2 },
  ];

  async onModuleInit() {
    await this.loadModel();
    await this.calibrateModel();
  }

  /**
   * Calibrate model by testing with known AI text to determine correct class index
   */
  private async calibrateModel() {
    if (!this.session || !this.tokenizer) {
      console.log('⚠️ LLM Detector: Cannot calibrate - model not loaded');
      return;
    }

    try {
      // Known AI-generated text sample
      const aiSample = "As an AI language model, I cannot provide personal opinions. However, I can offer some information on this topic.";
      const humanSample = "I went to the store yesterday and bought some groceries for dinner.";

      const aiLogits = await this.getRawLogits(aiSample);
      const humanLogits = await this.getRawLogits(humanSample);

      // Determine which index corresponds to AI class
      // AI text should have higher probability at AI class index
      const aiProb0 = this.softmax(aiLogits)[0];
      const humanProb0 = this.softmax(humanLogits)[0];

      if (aiProb0 > humanProb0) {
        this.aiClassIndex = 0;
        console.log('✅ LLM Detector calibrated: AI class = index 0');
      } else {
        this.aiClassIndex = 1;
        console.log('✅ LLM Detector calibrated: AI class = index 1');
      }

      console.log(`   AI sample: prob[0]=${(aiProb0 * 100).toFixed(1)}%, prob[1]=${((1 - aiProb0) * 100).toFixed(1)}%`);
      console.log(`   Human sample: prob[0]=${(humanProb0 * 100).toFixed(1)}%, prob[1]=${((1 - humanProb0) * 100).toFixed(1)}%`);

      this.isCalibrated = true;
    } catch (e) {
      console.error('❌ LLM Detector calibration failed:', e.message);
      this.aiClassIndex = 0; // Default assumption
    }
  }

  private softmax(logits: number[]): number[] {
    const maxLogit = Math.max(...logits);
    const expLogits = logits.map(l => Math.exp(l - maxLogit));
    const sum = expLogits.reduce((a, b) => a + b, 0);
    return expLogits.map(e => e / sum);
  }

  private async getRawLogits(text: string): Promise<number[]> {
    if (!this.session || !this.tokenizer) throw new Error('Model not loaded');

    const MAX_LENGTH = 384;
    const encoded = await this.tokenizer(text, {
      padding: true,
      truncation: true,
      max_length: MAX_LENGTH,
      return_tensor: false
    });

    const input_ids = encoded.input_ids;
    const attention_mask = encoded.attention_mask;
    const seqLen = input_ids.length;

    const inputIdsBigInt = new BigInt64Array(input_ids.map((x: any) => BigInt(x)));
    const attentionMaskBigInt = new BigInt64Array(attention_mask.map((x: any) => BigInt(x)));

    const feeds = {
      'input_ids': new ort.Tensor('int64', inputIdsBigInt, [1, seqLen]),
      'attention_mask': new ort.Tensor('int64', attentionMaskBigInt, [1, seqLen])
    };

    const results = await this.session.run(feeds);
    const logits = results['logits'].data as Float32Array;
    return [logits[0], logits[1]];
  }

  private async loadModel() {
    try {
      // Load ONNX model if exists
      if (fs.existsSync(this.MODEL_PATH)) {
        console.log('🤖 Loading LLM Detector ONNX model...');
        this.session = await ort.InferenceSession.create(this.MODEL_PATH);
        console.log('✅ LLM Detector model loaded');
      } else {
        console.log('⚠️ LLM Detector model not found, using heuristics');
      }

      // Load Tokenizer
      // Configure local model path for Xenova
      env.localModelPath = path.join(process.cwd(), '../onnx_models');
      env.allowRemoteModels = false; // Force local only

      const fullTokenizerPath = path.join(env.localModelPath, this.TOKENIZER_DIR);

      if (fs.existsSync(fullTokenizerPath)) {
        console.log('📖 Loading LLM Detector Tokenizer...');

        // Pass the folder name relative to env.localModelPath
        this.tokenizer = await AutoTokenizer.from_pretrained(this.TOKENIZER_DIR, {
          local_files_only: true
        });
        console.log('✅ LLM Detector Tokenizer loaded');
      } else {
        console.log(`⚠️ Tokenizer directory not found at ${fullTokenizerPath}`);
      }

      this.isReady = true;
    } catch (error) {
      console.error('❌ Failed to load LLM Detector components:', error);
      this.isReady = true; // Still mark as ready - will use heuristics
    }
  }

  /**
   * Detect if text is LLM-generated
   * @returns Score 0-1 (0 = human, 1 = AI/LLM)
   */
  async detect(text: string): Promise<{
    score: number;
    label: 'human' | 'ai';
    confidence: number;
    method: string;
  }> {
    if (!text || text.trim().length < 10) {
      return { score: 0, label: 'human', confidence: 0, method: 'too_short' };
    }

    let score = 0;
    let method = 'heuristic';

    // Try ONNX model first
    if (this.session && this.tokenizer) {
      try {
        score = await this.runInference(text);
        method = 'onnx_model';
      } catch (error) {
        console.error('ONNX inference failed, using heuristics:', error);
        score = this.heuristicAnalysis(text);
      }
    } else {
      // Fallback to heuristics
      score = this.heuristicAnalysis(text);
    }

    // Apply heuristic boost for obvious cases
    const heuristicScore = this.heuristicAnalysis(text);
    if (heuristicScore > score) {
      score = Math.max(score, heuristicScore * 0.8);
      method += '+heuristic_boost';
    }

    return {
      score: Math.round(score * 100) / 100,
      label: score > 0.5 ? 'ai' : 'human',
      confidence: Math.abs(score - 0.5) * 2, // 0-1 scale
      method
    };
  }

  private async runInference(text: string): Promise<number> {
    if (!this.session || !this.tokenizer) throw new Error('Model components not loaded');

    // Tokenize using Xenova tokenizer
    // DeBERTa usually expects 512, ensuring consistency with training (MAX_LENGTH=384 in notebook)
    const MAX_LENGTH = 384;

    const encoded = await this.tokenizer(text, {
      padding: true,
      truncation: true,
      max_length: MAX_LENGTH,
      return_tensor: false // Get JS arrays
    });

    const input_ids = encoded.input_ids;
    const attention_mask = encoded.attention_mask;

    // Ensure accurate sizing
    const seqLen = input_ids.length;

    const inputIdsBigInt = new BigInt64Array(input_ids.map((x: any) => BigInt(x)));
    const attentionMaskBigInt = new BigInt64Array(attention_mask.map((x: any) => BigInt(x)));

    const feeds = {
      'input_ids': new ort.Tensor('int64', inputIdsBigInt, [1, seqLen]),
      'attention_mask': new ort.Tensor('int64', attentionMaskBigInt, [1, seqLen])
    };

    const results = await this.session.run(feeds);
    const logits = results['logits'].data as Float32Array;

    // Softmax to get probability
    const probs = this.softmax([logits[0], logits[1]]);

    // Return probability of AI class using calibrated index
    return probs[this.aiClassIndex];
  }

  private heuristicAnalysis(text: string): number {
    let score = 0;
    const lowerText = text.toLowerCase();

    // Check patterns
    for (const { pattern, weight } of this.LLM_PATTERNS) {
      if (pattern.test(lowerText)) {
        score += weight;
      }
    }

    // Structural analysis
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);

    if (sentences.length >= 3) {
      // Check sentence length uniformity
      const lengths = sentences.map(s => s.trim().split(/\s+/).length);
      const avgLen = lengths.reduce((a, b) => a + b, 0) / lengths.length;
      const variance = lengths.reduce((a, b) => a + Math.pow(b - avgLen, 2), 0) / lengths.length;
      const stdDev = Math.sqrt(variance);

      // Low variance = more likely AI
      if (stdDev < 3 && avgLen > 8) {
        score += 0.15;
      }
    }

    // Check for numbered lists
    if (/^\d+\.\s/m.test(text)) {
      score += 0.1;
    }

    // Check for bullet points
    if (/^[-•*]\s/m.test(text)) {
      score += 0.1;
    }

    return Math.min(score, 1);
  }
}

