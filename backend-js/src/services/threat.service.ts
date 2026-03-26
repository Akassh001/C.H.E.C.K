import { Injectable, Logger } from '@nestjs/common';
import { OnnxService } from './onnx.service';
import { ClassifierService } from './detectors/classifier.service';
import { EmotionService } from './detectors/emotion.service';
import { EntityService } from './detectors/entity.service';
import { LLMDetectorService } from './detectors/llm-detector.service';
import { MisinfoDetectorService } from './detectors/misinfo-detector.service';
import { ShadowIdService } from './shadow-id.service';

export interface AnalysisResult {
  text: string;
  threat_detected: boolean;
  risk_score: number;
  verdict: string;
  model: string;
  category: string;
  details: {
    threat_score: number;
    fact_score: number;
    ai_score: number;
    llm_score: number;      // LLM-generated content probability
    misinfo_score: number;  // Misinformation probability
    malign_score: number;
  };
  recidivism?: {
    match: boolean;
    type: 'EXACT' | 'FUZZY' | 'NONE';
    count: number;
    id: string;
  };
  emotions: Record<string, number>;
  entities: {
    all: string[];
    categorized: Record<string, string[]>;
  };
  topics: string[];
  extracted: {
    ips: string[];
    urls: string[];
    emails: string[];
  };
  debug?: any;
}

@Injectable()
export class ThreatService {
  constructor(
    private readonly onnxService: OnnxService,
    private readonly classifierService: ClassifierService,
    private readonly emotionService: EmotionService,
    private readonly entityService: EntityService,
    private readonly llmDetector: LLMDetectorService,
    private readonly misinfoDetector: MisinfoDetectorService,
    private readonly shadowIdService: ShadowIdService,
  ) { }

  private readonly logger = new Logger(ThreatService.name);

  async analyze(text: string): Promise<AnalysisResult> {
    this.logger.debug(`Analysis request: ${text.substring(0, 80)}...`);

    // Check if models are loaded
    const threatLoaded = !!this.onnxService.threatSession;
    const factLoaded = !!this.onnxService.factSession;
    const aiLoaded = !!this.onnxService.aiSession;
    const vocabSize = this.onnxService.vocab.size;

    const hasModels = threatLoaded && factLoaded && aiLoaded;

    // ---------------------------------------------------------
    // 0. SHADOW ID CHECK (Deterministic Recidivism)
    // ---------------------------------------------------------
    this.logger.debug('Shadow ID check...');
    const shadowResult = this.shadowIdService.checkRecidivism(text);

    let recidivismData: {
      match: boolean;
      type: 'EXACT' | 'FUZZY' | 'NONE';
      count: number;
      id: string;
    } = {
      match: false,
      type: 'NONE',
      count: 0,
      id: 'UNKNOWN'
    };

    if (shadowResult.match) {
      this.logger.warn(`KNOWN THREAT [${shadowResult.type}] ID: ${shadowResult.signature?.id}`);

      recidivismData = {
        match: true,
        type: shadowResult.type,
        count: shadowResult.signature!.count,
        id: shadowResult.signature!.id
      };

      // If it's a known threat, we can fast-track or boost the score
      // For now, we'll let ONNX run but guarantee a minimum risk score
    } else {
      this.logger.debug('No matching Shadow ID signatures.');
    }

    // ... (Existing Analysis Logic) ...

    let threatScore = 0;
    let factScore = 0.5;
    let aiScore = 0;
    let modelUsed = 'Heuristic-Fallback';

    // [omitted existing logic for brevity...]

    // START OF REPLACEMENT FOR EXISTING LOGIC BLOCK
    if (hasModels) {
      this.logger.debug('Running ONNX inference...');
      modelUsed = 'ONNX-Neural-Ensemble-V1';

      try {
        // Threat Detection (using calibrated class index)
        this.logger.debug('[1/3] Threat Agent...');
        threatScore = await this.onnxService.runInference(
          this.onnxService.threatSession!,
          text,
          'threat'
        );


        // Fact Checking (misinfo detection, inverted for trust score)
        this.logger.debug('[2/3] Fact Agent...');
        const misinfoScore = await this.onnxService.runInference(
          this.onnxService.factSession!,
          text,
          'fact'
        );
        factScore = 1 - misinfoScore; // Invert: low misinfo = high trust


        // AI Detection (using calibrated class index)
        this.logger.debug('[3/3] AI Agent...');
        aiScore = await this.onnxService.runInference(
          this.onnxService.aiSession!,
          text,
          'ai'
        );


      } catch (error) {
        this.logger.error(`ONNX inference failed: ${error.message}`);
        modelUsed = `Heuristic (Error: ${error.message})`;
        const fallback = this.heuristicAnalysis(text);
        threatScore = fallback.threatScore;
        factScore = fallback.factScore;
        aiScore = fallback.aiScore;
      }
    } else {
      this.logger.warn('Models not loaded — using heuristic analysis');
      const fallback = this.heuristicAnalysis(text);
      threatScore = fallback.threatScore;
      factScore = fallback.factScore;
      aiScore = fallback.aiScore;
    }

    // ALWAYS apply heuristic boost for obvious scams (even when ONNX models are used)
    this.logger.debug('Applying heuristic keyword boost...');
    const heuristicBoost = this.heuristicAnalysis(text);
    if (heuristicBoost.threatScore > threatScore) {

      threatScore = heuristicBoost.threatScore;
      modelUsed += ' + Heuristic-Boost';
    }

    // ALSO boost factuality if heuristic says text is factual (no misinfo keywords)
    if (heuristicBoost.factScore > factScore) {

      factScore = heuristicBoost.factScore;
    }

    // ---------------------------------------------------------
    // SHADOW ID OVERRIDE IF RECIDIVISM DETECTED
    // ---------------------------------------------------------
    if (shadowResult.match) {
      this.logger.debug('Shadow ID override: boosting threat score for recidivism.');
      threatScore = Math.max(threatScore, 0.95);
      modelUsed += ' + SHADOW-ID (RECIDIVISM)';
    }

    // Combined Risk Score
    const riskScore = threatScore * 0.5 + (1 - factScore) * 0.3 + aiScore * 0.2;

    // Determine verdict
    let verdict = 'Safe';
    if (recidivismData.match) verdict = 'KNOWN THREAT (RECIDIVISM)';
    else if (riskScore > 0.7) verdict = 'CRITICAL THREAT';
    else if (riskScore > 0.5) verdict = 'High Risk';
    else if (riskScore > 0.3) verdict = 'Moderate Risk';
    else if (riskScore > 0.15) verdict = 'Low Risk';

    // Run additional detectors
    const category = this.classifierService.categorize(text, riskScore);
    const emotions = this.emotionService.detect(text);
    const entities = this.entityService.extract(text);
    const topics = this.classifierService.getRelatedTopics(text);

    // Run NEW detectors (LLM & Misinformation)
    const llmResult = await this.llmDetector.detect(text);
    const misinfoResult = await this.misinfoDetector.detect(text);

    // ---------------------------------------------------------
    // SHADOW ID REGISTRATION (If high risk)
    // ---------------------------------------------------------
    if (threatScore > 0.7 && !shadowResult.match) {
      this.logger.debug('Registering new threat signature to ShadowDB...');
      const newSig = this.shadowIdService.registerThreat(text, 'unknown', [category]);
      recidivismData = {
        match: false,
        type: 'NONE',
        count: 1,
        id: newSig.id
      };
    }

    this.logger.log(`✅ Analysis: risk=${(riskScore * 100).toFixed(0)}% verdict="${verdict}" category=${category} model=${modelUsed}`);

    return {
      text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
      threat_detected: threatScore > 0.5,
      risk_score: Math.round(riskScore * 100) / 100,
      verdict,
      model: modelUsed,
      category,
      details: {
        threat_score: Math.round(threatScore * 100) / 100,
        fact_score: Math.round(factScore * 100) / 100,
        ai_score: Math.round(aiScore * 100) / 100,
        llm_score: Math.round(llmResult.score * 100) / 100,
        misinfo_score: Math.round(misinfoResult.score * 100) / 100,
        malign_score: Math.round(threatScore * 100)
      },
      recidivism: recidivismData,
      emotions,
      entities,
      topics,
      extracted: {
        ips: this.entityService.extractIPs(text),
        urls: this.entityService.extractURLs(text),
        emails: this.entityService.extractEmails(text)
      },
      debug: {
        models_loaded: { threat: threatLoaded, fact: factLoaded, ai: aiLoaded },
        vocab_size: vocabSize,
        model_used: modelUsed,
        llm_method: llmResult.method,
        misinfo_categories: misinfoResult.categories
      }
    };
  }

  private heuristicAnalysis(text: string): { threatScore: number; factScore: number; aiScore: number } {


    // High-threat keywords (violence, malware, exploits)
    const highThreatKeywords = ['hack', 'attack', 'bomb', 'kill', 'terror', 'exploit', 'malware', 'virus', 'ddos', 'ransom', 'phishing'];

    // Scam/Phishing keywords (very common in scams)
    const scamKeywords = ['free', 'click', 'prize', 'winner', 'urgent', 'claim', 'won', 'congratulations', 'selected', 'limited time', 'act now', 'verify', 'password', 'bank', 'account', 'gift', 'giveaway', 'bitcoin', 'crypto', 'investment', 'profit', 'iphone', 'samsung', 'lottery'];

    // Scam PHRASES (combinations that are almost always scams)
    const scamPhrases = [
      'click this link',
      'free iphone',
      'free samsung',
      'you have won',
      'you are selected',
      'claim your prize',
      'verify your account',
      'confirm your identity',
      'limited offer',
      'act now',
      'urgent action',
      'receive a free',
      'get a free',
      'won a prize',
      'lottery winner',
      'bank account suspended',
      'password expired'
    ];

    const misinfoKeywords = ['fake', 'hoax', 'lie', 'conspiracy', 'secret', 'truth about', 'wake up', 'sheep'];
    const aiKeywords = ['as an ai', 'language model', 'openai', 'chatgpt', 'i cannot', 'i\'m sorry'];

    const lowerText = text.toLowerCase();

    let threatScore = 0;

    // Check for scam PHRASES first (higher weight = 0.35 each)
    for (const phrase of scamPhrases) {
      if (lowerText.includes(phrase)) {
        threatScore += 0.35;
      }
    }

    // Check high-threat keywords (0.2 each)
    for (const kw of highThreatKeywords) {
      if (lowerText.includes(kw)) {
        threatScore += 0.2;
      }
    }

    // Check scam keywords (0.15 each)
    for (const kw of scamKeywords) {
      if (lowerText.includes(kw)) {
        threatScore += 0.15;
      }
    }

    threatScore = Math.min(threatScore, 1);

    let misinfoScore = 0;
    for (const kw of misinfoKeywords) {
      if (lowerText.includes(kw)) {
        misinfoScore += 0.2;
      }
    }
    const factScore = 1 - Math.min(misinfoScore, 0.8);

    let aiScore = 0;
    for (const kw of aiKeywords) {
      if (lowerText.includes(kw)) {
        aiScore += 0.25;
      }
    }
    aiScore = Math.min(aiScore, 1);



    return { threatScore, factScore, aiScore };
  }
}
