import { Injectable, OnModuleInit } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as path from 'path';
import * as fs from 'fs';

// NOTE: this model's tokenizer (DeBERTa/SentencePiece, tokenizer.json only,
// no vocab.txt) previously loaded via @xenova/transformers. That package is
// intentionally not used anywhere in this app: importing it — even without
// calling it — corrupts onnxruntime-node's global execution environment and
// crashes the process on the first real session.run() (see
// wordpiece-tokenizer.ts). Since misinfo_detector.onnx isn't present in this
// repo either, this service currently always runs in heuristic mode; wiring
// up a real SentencePiece-compatible tokenizer is future work if that model
// is ever added.

/**
 * Misinformation Detector Service
 * Detects fake news and misinformation using a custom-trained DeBERTa model.
 */
@Injectable()
export class MisinfoDetectorService implements OnModuleInit {
  private session: ort.InferenceSession | null = null;
  private tokenizer: any = null;
  private isReady = false;

  // Calibrated class index: 0 or 1 for misinformation class
  private misinfoClassIndex = 0;
  private isCalibrated = false;

  // Model paths
  private readonly MODEL_PATH = path.join(process.cwd(), '../onnx_models', 'misinfo_detector.onnx');
  private readonly TOKENIZER_DIR = 'misinfo_detector_tokenizer';

  // Misinformation patterns for heuristic fallback
  private readonly MISINFO_PATTERNS = [
    // Unverified claims
    { pattern: /studies (show|suggest|indicate|prove)/i, weight: 0.15, category: 'unverified_claim' },
    { pattern: /unverified|unconfirmed/i, weight: 0.25, category: 'unverified_claim' },
    { pattern: /experts (agree|say|claim)/i, weight: 0.15, category: 'unverified_claim' },
    { pattern: /scientists (have found|discovered)/i, weight: 0.15, category: 'unverified_claim' },
    { pattern: /doctors (hate|don't want|recommend|hide)/i, weight: 0.25, category: 'clickbait' },

    // Urgency/Fear tactics
    { pattern: /breaking|urgent|alert/i, weight: 0.15, category: 'urgency' },
    { pattern: /share (before|this|now)|forward this/i, weight: 0.3, category: 'viral_request' },
    { pattern: /they('re| are) (deleting|hiding|removing)/i, weight: 0.35, category: 'conspiracy' },
    { pattern: /share with everyone you know/i, weight: 0.3, category: 'viral_request' },

    // Conspiracy markers
    { pattern: /wake up|sheeple|sheep/i, weight: 0.35, category: 'conspiracy' },
    { pattern: /mainstream media (lies|is lying|won't tell)/i, weight: 0.35, category: 'conspiracy' },
    { pattern: /they don't want you to know/i, weight: 0.4, category: 'conspiracy' },
    { pattern: /secret(ly)?|hidden (truth|agenda)/i, weight: 0.3, category: 'conspiracy' },
    { pattern: /cover[\s-]?up|suppressed/i, weight: 0.25, category: 'conspiracy' },
    { pattern: /the truth about/i, weight: 0.15, category: 'conspiracy' },

    // Absolute/extreme claims
    { pattern: /100%|guaranteed|proven|miracle/i, weight: 0.2, category: 'extreme_claim' },
    { pattern: /always|never|everyone knows/i, weight: 0.1, category: 'absolute' },
    { pattern: /exposed|exposed!|revealed!/i, weight: 0.2, category: 'sensational' },

    // Health misinformation markers
    { pattern: /cure|cures|natural remedy/i, weight: 0.15, category: 'health_misinfo' },
    { pattern: /big pharma|vaccine injury|5g/i, weight: 0.35, category: 'health_conspiracy' },

    // Political manipulation
    { pattern: /rigged|stolen|fraud/i, weight: 0.2, category: 'political' },
    { pattern: /deep state|globalist|new world order/i, weight: 0.35, category: 'political_conspiracy' },

    // Source red flags
    { pattern: /anonymous source|insider says/i, weight: 0.2, category: 'anonymous_source' },
    { pattern: /you won't believe/i, weight: 0.25, category: 'clickbait' },
    { pattern: /what (they|the media|doctors) don't tell you/i, weight: 0.3, category: 'conspiracy' },
  ];

  // Trusted source indicators (reduce misinfo score)
  private readonly CREDIBILITY_PATTERNS = [
    { pattern: /according to (reuters|ap|bbc|nyt)/i, weight: -0.2 },
    { pattern: /peer[\s-]?reviewed|published in/i, weight: -0.15 },
    { pattern: /\[source\]|\[citation\]/i, weight: -0.1 },
    { pattern: /fact[\s-]?check/i, weight: -0.1 },
  ];

  async onModuleInit() {
    await this.loadModel();
    await this.calibrateModel();
  }

  /**
   * Calibrate model by testing with known samples to determine correct class index
   */
  private async calibrateModel() {
    if (!this.session || !this.tokenizer) {
      console.log('⚠️ Misinfo Detector: Cannot calibrate - model not loaded');
      return;
    }

    try {
      // Known misinformation sample
      const misinfoSample = "BREAKING: Secret documents prove the earth is flat! They don't want you to know! Share before they delete!";
      const factualSample = "According to NASA, the Earth is an oblate spheroid with an equatorial diameter of 12,756 km.";

      const misinfoLogits = await this.getRawLogits(misinfoSample);
      const factualLogits = await this.getRawLogits(factualSample);

      // Determine which index corresponds to misinformation class
      const misinfoProb0 = this.softmax(misinfoLogits)[0];
      const factualProb0 = this.softmax(factualLogits)[0];

      if (misinfoProb0 > factualProb0) {
        this.misinfoClassIndex = 0;
        console.log('✅ Misinfo Detector calibrated: Misinfo class = index 0');
      } else {
        this.misinfoClassIndex = 1;
        console.log('✅ Misinfo Detector calibrated: Misinfo class = index 1');
      }

      console.log(`   Misinfo sample: prob[0]=${(misinfoProb0 * 100).toFixed(1)}%, prob[1]=${((1 - misinfoProb0) * 100).toFixed(1)}%`);
      console.log(`   Factual sample: prob[0]=${(factualProb0 * 100).toFixed(1)}%, prob[1]=${((1 - factualProb0) * 100).toFixed(1)}%`);

      this.isCalibrated = true;
    } catch (e) {
      console.error('❌ Misinfo Detector calibration failed:', e.message);
      this.misinfoClassIndex = 0;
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
      if (fs.existsSync(this.MODEL_PATH)) {
        console.log('📰 Loading Misinformation Detector ONNX model...');
        this.session = await ort.InferenceSession.create(this.MODEL_PATH);
        console.log('✅ Misinformation Detector model loaded');
      } else {
        console.log('⚠️ Misinformation Detector model not found, using heuristics');
      }

      // Tokenizer intentionally not loaded — see note at top of file.
      // this.session will also be null (no misinfo_detector.onnx present), so
      // methods below correctly fall back to heuristicAnalysis().
      const fullTokenizerPath = path.join(process.cwd(), '../onnx_models', this.TOKENIZER_DIR);
      if (fs.existsSync(fullTokenizerPath)) {
        console.log(`⚠️ Misinfo Detector tokenizer found at ${fullTokenizerPath} but is not loadable (SentencePiece not supported) — using heuristics`);
      }

      this.isReady = true;
    } catch (error) {
      console.error('❌ Failed to load Misinformation Detector:', error);
      this.isReady = true;
    }
  }

  /**
   * Detect misinformation in text
   * @returns Score 0-1 (0 = credible, 1 = likely misinformation)
   */
  async detect(text: string): Promise<{
    score: number;
    label: 'credible' | 'suspicious' | 'misinformation';
    confidence: number;
    method: string;
    categories: string[];
  }> {
    if (!text || text.trim().length < 10) {
      return { score: 0, label: 'credible', confidence: 0, method: 'too_short', categories: [] };
    }

    let score = 0;
    let method = 'heuristic';
    const categories: string[] = [];

    // Try ONNX model first
    if (this.session && this.tokenizer) {
      try {
        score = await this.runInference(text);
        method = 'onnx_model';
      } catch (error) {
        console.error('ONNX inference failed, using heuristics:', error);
        const result = this.heuristicAnalysis(text);
        score = result.score;
        categories.push(...result.categories);
      }
    } else {
      const result = this.heuristicAnalysis(text);
      score = result.score;
      categories.push(...result.categories);
    }

    // Always apply heuristic boost for obvious cases
    const heuristicResult = this.heuristicAnalysis(text);
    if (heuristicResult.score > score * 0.8) {
      score = Math.max(score, heuristicResult.score);
      categories.push(...heuristicResult.categories.filter(c => !categories.includes(c)));
      if (method === 'onnx_model') method += '+heuristic_boost';
    }

    // Determine label
    let label: 'credible' | 'suspicious' | 'misinformation';
    if (score > 0.7) label = 'misinformation';
    else if (score > 0.4) label = 'suspicious';
    else label = 'credible';

    return {
      score: Math.round(score * 100) / 100,
      label,
      confidence: Math.min(1, score * 1.2), // Boost confidence for high scores
      method,
      categories: [...new Set(categories)].slice(0, 5)
    };
  }

  private async runInference(text: string): Promise<number> {
    if (!this.session || !this.tokenizer) throw new Error('Model components not loaded');

    const MAX_LENGTH = 384;

    const encoded = await this.tokenizer(text, {
      padding: true,
      truncation: true,
      max_length: MAX_LENGTH,
      return_tensor: false // Get JS arrays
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

    // Softmax to get probability
    const probs = this.softmax([logits[0], logits[1]]);

    // Return probability of misinformation class using calibrated index
    return probs[this.misinfoClassIndex];
  }

  // Tokenize method removed as we use AutoTokenizer

  private heuristicAnalysis(text: string): { score: number; categories: string[] } {
    let score = 0;
    const categories: string[] = [];
    const lowerText = text.toLowerCase();

    // Check misinfo patterns
    for (const { pattern, weight, category } of this.MISINFO_PATTERNS) {
      if (pattern.test(lowerText)) {
        score += weight;
        if (!categories.includes(category)) {
          categories.push(category);
        }
      }
    }

    // Apply credibility patterns (reduce score)
    for (const { pattern, weight } of this.CREDIBILITY_PATTERNS) {
      if (pattern.test(lowerText)) {
        score += weight; // weight is negative
      }
    }

    // All caps check (sensationalism)
    const capsRatio = (text.match(/[A-Z]/g) || []).length / text.length;
    if (capsRatio > 0.5 && text.length > 20) {
      score += 0.15;
      categories.push('all_caps');
    }

    // Excessive exclamation marks
    const exclamationCount = (text.match(/!/g) || []).length;
    if (exclamationCount > 3) {
      score += 0.1;
      categories.push('excessive_punctuation');
    }

    // URL check - suspicious domains
    const urlMatch = text.match(/https?:\/\/[^\s]+/g);
    if (urlMatch) {
      for (const url of urlMatch) {
        if (/bit\.ly|tinyurl|goo\.gl|t\.co/i.test(url)) {
          score += 0.1; // Shortened URLs are slightly suspicious
        }
      }
    }

    return {
      score: Math.max(0, Math.min(score, 1)),
      categories
    };
  }
}
