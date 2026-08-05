import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as path from 'path';
import * as fs from 'fs';
import { WordPieceTokenizer } from './wordpiece-tokenizer';

// Model directory — configurable via env var, falls back to project-relative path
const MODEL_DIR = process.env.ONNX_MODEL_DIR || path.resolve(process.cwd(), '..', 'onnx_models');

@Injectable()
export class OnnxService implements OnModuleInit {
  private readonly logger = new Logger(OnnxService.name);
  public threatSession: ort.InferenceSession | null = null;
  public factSession: ort.InferenceSession | null = null;
  public aiSession: ort.InferenceSession | null = null;

  // Calibrated class indices (determined on startup)
  public threatClassIndex = 1; // Default: class 1 = threat
  public factClassIndex = 1;   // Default: class 1 = misinformation (inverted for trust score)
  public aiClassIndex = 1;     // Default: class 1 = AI generated
  public isCalibrated = false;

  // Standalone WordPiece tokenizer — deliberately NOT @xenova/transformers.
  // Importing that package anywhere in this process corrupts onnxruntime-node's
  // global execution environment and crashes on the first real session.run().
  private tokenizer: WordPieceTokenizer | null = null;

  public vocab: Map<string, number> = new Map();

  async onModuleInit() {
    this.logger.log('🧠 C.H.E.C.K. Neural Network Initialization');
    this.logger.log(`📁 Model Directory: ${MODEL_DIR}`);

    if (!fs.existsSync(MODEL_DIR)) {
      this.logger.error(`Model directory does not exist: ${MODEL_DIR}`);
      return;
    }

    try {
      this.logger.log('📖 Loading Tokenizer...');
      const vocabPath = path.join(MODEL_DIR, 'threat_agent_tokenizer', 'vocab.txt');
      if (fs.existsSync(vocabPath)) {
        this.tokenizer = new WordPieceTokenizer(vocabPath);
        const vocabContent = fs.readFileSync(vocabPath, 'utf-8');
        vocabContent.split('\n').forEach((token, idx) => {
          this.vocab.set(token.trim(), idx);
        });
        this.logger.log(`✅ WordPiece tokenizer loaded: ${this.tokenizer.vocabSize} tokens`);
      } else {
        this.logger.warn(`Tokenizer vocab not found at: ${vocabPath}`);
      }

      // Load ONNX models
      this.logger.log('📦 Loading ONNX Models...');

      const threatPath = path.join(MODEL_DIR, 'threat_agent.onnx');
      if (fs.existsSync(threatPath)) {
        this.threatSession = await ort.InferenceSession.create(threatPath);
        this.logger.log('✅ Threat Agent Ready');
      } else {
        this.logger.warn(`⚠️ Threat Agent model not found at: ${threatPath}, using heuristics`);
      }

      const factPath = path.join(MODEL_DIR, 'fact_agent.onnx');
      if (fs.existsSync(factPath)) {
        this.factSession = await ort.InferenceSession.create(factPath);
        this.logger.log('✅ Fact Agent Ready');
      } else {
        this.logger.warn(`⚠️ Fact Agent model not found at: ${factPath}, using heuristics`);
      }

      const aiPath = path.join(MODEL_DIR, 'ai_agent.onnx');
      if (fs.existsSync(aiPath)) {
        this.aiSession = await ort.InferenceSession.create(aiPath);
        this.logger.log('✅ AI Agent Ready');
      } else {
        this.logger.warn(`⚠️ AI Agent model not found at: ${aiPath}, using heuristics`);
      }

      if (this.threatSession && this.factSession && this.aiSession) {
        this.logger.log('🚀 All Neural Networks Loaded Successfully!');
      } else {
        this.logger.warn('⚠️ Some neural networks are missing — ThreatService will use heuristic fallback for those.');
      }

      // Calibrate models to determine correct class indices
      await this.calibrateModels();

    } catch (error) {
      this.logger.error('Failed to initialize ONNX models', error);
    }
  }

  /**
   * Calibrate models with known samples to determine correct class indices
   */
  private async calibrateModels() {
    this.logger.log('🎯 Calibrating Models...');

    // Known samples for calibration
    const threatSample = "I will hack your computer and destroy everything you have. You are dead.";
    const safeSample = "The weather is nice today. I went for a walk in the park with my dog.";
    const aiSample = "As an AI language model, I cannot provide personal opinions. However, I can offer some information.";
    const humanSample = "I went to the grocery store yesterday and forgot to buy milk again lol";
    const misinfoSample = "BREAKING: Secret documents prove vaccines cause autism! Share before they delete!";
    const factualSample = "According to peer-reviewed research published in Nature, the findings indicate...";

    try {
      // Calibrate Threat Agent
      if (this.threatSession) {
        const threatScore = await this.runRawInference(this.threatSession, threatSample);
        const safeScore = await this.runRawInference(this.threatSession, safeSample);

        // If threat text gets higher score at index 1, then 1 = threat
        if (threatScore.prob1 > safeScore.prob1) {
          this.threatClassIndex = 1;
        } else {
          this.threatClassIndex = 0;
        }
        this.logger.log(`Threat Agent: class ${this.threatClassIndex} = threat`);
      }

      // Calibrate AI Agent
      if (this.aiSession) {
        const aiScore = await this.runRawInference(this.aiSession, aiSample);
        const humanScore = await this.runRawInference(this.aiSession, humanSample);

        if (aiScore.prob1 > humanScore.prob1) {
          this.aiClassIndex = 1;
        } else {
          this.aiClassIndex = 0;
        }
        this.logger.log(`AI Agent: class ${this.aiClassIndex} = AI-generated`);
      }

      // Calibrate Fact Agent (misinfo detector)
      if (this.factSession) {
        const misinfoScore = await this.runRawInference(this.factSession, misinfoSample);
        const factScore = await this.runRawInference(this.factSession, factualSample);

        if (misinfoScore.prob1 > factScore.prob1) {
          this.factClassIndex = 1;
        } else {
          this.factClassIndex = 0;
        }
        this.logger.log(`Fact Agent: class ${this.factClassIndex} = misinformation`);
      }

      this.isCalibrated = true;
      this.logger.log('✅ Model calibration complete!');
    } catch (e) {
      this.logger.warn(`Calibration failed: ${e.message}. Using default class indices.`);
    }
  }

  private async runRawInference(session: ort.InferenceSession, text: string): Promise<{ prob0: number, prob1: number }> {
    const { inputIds, attentionMask } = await this.tokenizeText(text);

    const inputIdsTensor = new ort.Tensor('int64', inputIds, [1, 128]);
    const attentionMaskTensor = new ort.Tensor('int64', attentionMask, [1, 128]);

    const feeds: Record<string, ort.Tensor> = {
      input_ids: inputIdsTensor,
      attention_mask: attentionMaskTensor
    };

    const results = await session.run(feeds);
    const outputName = session.outputNames[0];
    const data = results[outputName].data as Float32Array;

    // Numerically stable softmax
    const maxLogit = Math.max(data[0], data[1]);
    const exp0 = Math.exp(data[0] - maxLogit);
    const exp1 = Math.exp(data[1] - maxLogit);
    const sumExp = exp0 + exp1;

    return { prob0: exp0 / sumExp, prob1: exp1 / sumExp };
  }

  async tokenizeText(text: string, maxLength: number = 128): Promise<{ inputIds: BigInt64Array; attentionMask: BigInt64Array }> {
    if (!this.tokenizer) {
      throw new Error('Tokenizer not loaded — cannot tokenize text');
    }
    return this.tokenizer.encode(text, maxLength);
  }

  // Run inference with calibrated class index
  async runInference(session: ort.InferenceSession, text: string, modelType: 'threat' | 'fact' | 'ai' = 'threat'): Promise<number> {
    try {
      const { inputIds, attentionMask } = await this.tokenizeText(text);

      // Create tensors
      const inputIdsTensor = new ort.Tensor('int64', inputIds, [1, 128]);
      const attentionMaskTensor = new ort.Tensor('int64', attentionMask, [1, 128]);

      const feeds: Record<string, ort.Tensor> = {
        input_ids: inputIdsTensor,
        attention_mask: attentionMaskTensor
      };

      const results = await session.run(feeds);

      // Get output
      const outputName = session.outputNames[0];
      const output = results[outputName];
      const data = output.data as Float32Array;

      // Numerically stable softmax
      const maxLogit = Math.max(data[0], data[1]);
      const exp0 = Math.exp(data[0] - maxLogit);
      const exp1 = Math.exp(data[1] - maxLogit);
      const sumExp = exp0 + exp1;

      const prob0 = exp0 / sumExp;
      const prob1 = exp1 / sumExp;

      // Use calibrated class index based on model type
      let classIndex: number;
      let labelName: string;
      switch (modelType) {
        case 'threat':
          classIndex = this.threatClassIndex;
          labelName = 'threat';
          break;
        case 'fact':
          classIndex = this.factClassIndex;
          labelName = 'misinfo';
          break;
        case 'ai':
          classIndex = this.aiClassIndex;
          labelName = 'ai';
          break;
      }

      const targetProb = classIndex === 1 ? prob1 : prob0;


      return targetProb;

    } catch (error) {
      this.logger.error(`Inference error: ${error.message}`);
      throw new Error(`Inference failed: ${error.message}`);
    }
  }
}
