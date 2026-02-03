import { Injectable, OnModuleInit } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as path from 'path';
import * as fs from 'fs';
import * as url from 'url';

// Model directory
const MODEL_DIR = 'd:/ccp-phase-1/onnx_models';

// Dynamic import for @xenova/transformers (ESM module)
let AutoTokenizer: any = null;

@Injectable()
export class OnnxService implements OnModuleInit {
  public threatSession: ort.InferenceSession | null = null;
  public factSession: ort.InferenceSession | null = null;
  public aiSession: ort.InferenceSession | null = null;

  // Calibrated class indices (determined on startup)
  public threatClassIndex = 1; // Default: class 1 = threat
  public factClassIndex = 1;   // Default: class 1 = misinformation (inverted for trust score)
  public aiClassIndex = 1;     // Default: class 1 = AI generated
  public isCalibrated = false;

  // HuggingFace-compatible tokenizer for maximum accuracy
  private tokenizer: any = null;

  // Fallback vocab for basic tokenization
  public vocab: Map<string, number> = new Map();

  async onModuleInit() {
    console.log('\n' + '='.repeat(60));
    console.log('🧠 C.H.E.C.K. Neural Network Initialization');
    console.log('='.repeat(60));
    console.log('📁 Model Directory:', MODEL_DIR);

    if (!fs.existsSync(MODEL_DIR)) {
      console.error('❌ Model directory does not exist!');
      return;
    }

    try {
      // Try to load HuggingFace tokenizer for maximum accuracy
      console.log('\n📖 Loading Tokenizer...');
      try {
        // @ts-ignore
        const transformers = await import('@xenova/transformers');

        // Configure for local loading
        transformers.env.allowLocalModels = true;
        transformers.env.useBrowserCache = false;

        // POINT TO THE *PARENT* DIRECTORY OF THE TOKENIZER
        // This is d:/ccp-phase-1/onnx_models
        transformers.env.localModelPath = 'd:/ccp-phase-1/onnx_models';

        AutoTokenizer = transformers.AutoTokenizer;

        console.log('   📂 Model Base Path:', transformers.env.localModelPath);
        console.log('   📂 Loading Model: threat_agent_tokenizer');

        // Load by FOLDER NAME inside the base path
        this.tokenizer = await AutoTokenizer.from_pretrained('threat_agent_tokenizer', {
          local_files_only: true
        });
        console.log('   ✅ HuggingFace Tokenizer loaded (Maximum Accuracy Mode)');
      } catch (e) {
        console.warn('   ⚠️ HuggingFace tokenizer failed:', e.message);
        console.log('   ℹ️ Falling back to basic vocabulary');

        // Load fallback vocab
        const vocabPath = path.join(MODEL_DIR, 'threat_agent_tokenizer', 'vocab.txt');
        if (fs.existsSync(vocabPath)) {
          const vocabContent = fs.readFileSync(vocabPath, 'utf-8');
          vocabContent.split('\n').forEach((token, idx) => {
            this.vocab.set(token.trim(), idx);
          });
          console.log(`   ✅ Fallback vocab loaded: ${this.vocab.size} tokens`);
        }
      }

      // Load ONNX models
      console.log('\n📦 Loading ONNX Models...');

      const threatPath = path.join(MODEL_DIR, 'threat_agent.onnx');
      if (fs.existsSync(threatPath)) {
        console.log('   [THREAT AGENT] Loading...');
        this.threatSession = await ort.InferenceSession.create(threatPath);
        console.log('   ✅ Threat Agent Ready');
        console.log('      Inputs:', this.threatSession.inputNames);
        console.log('      Outputs:', this.threatSession.outputNames);
      }

      const factPath = path.join(MODEL_DIR, 'fact_agent.onnx');
      if (fs.existsSync(factPath)) {
        console.log('   [FACT AGENT] Loading...');
        this.factSession = await ort.InferenceSession.create(factPath);
        console.log('   ✅ Fact Agent Ready');
      }

      const aiPath = path.join(MODEL_DIR, 'ai_agent.onnx');
      if (fs.existsSync(aiPath)) {
        console.log('   [AI AGENT] Loading...');
        this.aiSession = await ort.InferenceSession.create(aiPath);
        console.log('   ✅ AI Agent Ready');
      }

      console.log('\n' + '='.repeat(60));
      console.log('🚀 All Neural Networks Loaded Successfully!');
      console.log('='.repeat(60) + '\n');

      // Calibrate models to determine correct class indices
      await this.calibrateModels();

    } catch (error) {
      console.error('\n❌ Failed to initialize:', error);
    }
  }

  /**
   * Calibrate models with known samples to determine correct class indices
   */
  private async calibrateModels() {
    console.log('\n🎯 Calibrating Models...');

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
        console.log(`   Threat Agent: class ${this.threatClassIndex} = threat`);
        console.log(`      Threat text: [${(threatScore.prob0 * 100).toFixed(1)}%, ${(threatScore.prob1 * 100).toFixed(1)}%]`);
        console.log(`      Safe text: [${(safeScore.prob0 * 100).toFixed(1)}%, ${(safeScore.prob1 * 100).toFixed(1)}%]`);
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
        console.log(`   AI Agent: class ${this.aiClassIndex} = AI-generated`);
        console.log(`      AI text: [${(aiScore.prob0 * 100).toFixed(1)}%, ${(aiScore.prob1 * 100).toFixed(1)}%]`);
        console.log(`      Human text: [${(humanScore.prob0 * 100).toFixed(1)}%, ${(humanScore.prob1 * 100).toFixed(1)}%]`);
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
        console.log(`   Fact Agent: class ${this.factClassIndex} = misinformation`);
        console.log(`      Misinfo text: [${(misinfoScore.prob0 * 100).toFixed(1)}%, ${(misinfoScore.prob1 * 100).toFixed(1)}%]`);
        console.log(`      Factual text: [${(factScore.prob0 * 100).toFixed(1)}%, ${(factScore.prob1 * 100).toFixed(1)}%]`);
      }

      this.isCalibrated = true;
      console.log('✅ Model calibration complete!\n');
    } catch (e) {
      console.error('❌ Calibration failed:', e.message);
      console.log('   Using default class indices\n');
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

  // Tokenize using HuggingFace tokenizer (or fallback)
  async tokenizeText(text: string, maxLength: number = 128): Promise<{ inputIds: BigInt64Array; attentionMask: BigInt64Array }> {

    // Use HuggingFace tokenizer if available (maximum accuracy)
    if (this.tokenizer) {
      const encoded = await this.tokenizer(text, {
        padding: 'max_length',
        truncation: true,
        max_length: maxLength,
        return_tensors: false
      });

      console.log('      Raw Tokenizer Output Keys:', Object.keys(encoded));

      // Handle if it returns a Tensor object
      const rawIds = encoded.input_ids.data || encoded.input_ids;
      const rawMask = encoded.attention_mask.data || encoded.attention_mask;

      const inputIds = new BigInt64Array(maxLength);
      const attentionMask = new BigInt64Array(maxLength);

      console.log('      rawIds sample [0]:', rawIds[0]);
      try { console.log('      rawIds sample [0] JSON:', JSON.stringify(rawIds[0])); } catch (e) { }

      const processToken = (val: any): bigint => {
        if (val === undefined || val === null) return BigInt(0);
        if (typeof val === 'bigint') return val;
        if (typeof val === 'number') return BigInt(val);
        if (typeof val === 'string') return BigInt(val);
        // If it's an object with 'data' (Tensor scalar)
        if (typeof val === 'object' && val.data) return BigInt(Number(val.data));
        // If it's a wrapper object like [Number: 101]
        try { return BigInt(Number(val)); } catch (e) { return BigInt(0); }
      };

      for (let i = 0; i < maxLength; i++) {
        // Safe access
        const idVal = rawIds[i];
        const maskVal = rawMask[i];

        inputIds[i] = processToken(idVal);
        attentionMask[i] = processToken(maskVal);
      }

      return { inputIds, attentionMask };
    }

    // Fallback: Basic BERT tokenization
    return this.tokenizeFallback(text, maxLength);
  }

  // Fallback tokenization
  private tokenizeFallback(text: string, maxLength: number = 128): { inputIds: BigInt64Array; attentionMask: BigInt64Array } {
    const tokens: number[] = [];
    const CLS = this.vocab.get('[CLS]') || 101;
    const SEP = this.vocab.get('[SEP]') || 102;
    const UNK = this.vocab.get('[UNK]') || 100;
    const PAD = this.vocab.get('[PAD]') || 0;

    tokens.push(CLS);

    const words = text.toLowerCase().replace(/[^\w\s]/g, ' ').split(/\s+/).filter(w => w);

    for (const word of words) {
      if (tokens.length >= maxLength - 1) break;

      if (this.vocab.has(word)) {
        tokens.push(this.vocab.get(word)!);
      } else {
        let found = false;
        for (let i = word.length; i > 0; i--) {
          const subword = word.substring(0, i);
          if (this.vocab.has(subword)) {
            tokens.push(this.vocab.get(subword)!);
            found = true;
            break;
          }
        }
        if (!found) tokens.push(UNK);
      }
    }

    tokens.push(SEP);

    const inputIds = new BigInt64Array(maxLength);
    const attentionMask = new BigInt64Array(maxLength);

    for (let i = 0; i < maxLength; i++) {
      if (i < tokens.length) {
        inputIds[i] = BigInt(tokens[i]);
        attentionMask[i] = BigInt(1);
      } else {
        inputIds[i] = BigInt(PAD);
        attentionMask[i] = BigInt(0);
      }
    }

    return { inputIds, attentionMask };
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
      console.log(`      Logits: [${data[0]?.toFixed(4)}, ${data[1]?.toFixed(4)}] -> ${labelName}=${(targetProb * 100).toFixed(1)}%`);

      return targetProb;

    } catch (error) {
      console.error('      ❌ Inference error:', error);
      throw new Error(`Inference failed: ${error.message}`);
    }
  }
}
