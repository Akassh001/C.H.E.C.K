import { Injectable } from '@nestjs/common';
import { OnnxService } from './onnx.service';
import { ClassifierService } from './detectors/classifier.service';
import { EmotionService } from './detectors/emotion.service';
import { EntityService } from './detectors/entity.service';
import { LLMDetectorService } from './detectors/llm-detector.service';
import { MisinfoDetectorService } from './detectors/misinfo-detector.service';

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
  ) { }

  async analyze(text: string): Promise<AnalysisResult> {
    console.log('\n' + '='.repeat(60));
    console.log('🔬 ANALYSIS REQUEST');
    console.log('='.repeat(60));
    console.log('📝 Text:', text.substring(0, 100) + (text.length > 100 ? '...' : ''));

    // Check if models are loaded
    const threatLoaded = !!this.onnxService.threatSession;
    const factLoaded = !!this.onnxService.factSession;
    const aiLoaded = !!this.onnxService.aiSession;
    const vocabSize = this.onnxService.vocab.size;

    console.log('\n📊 MODEL STATUS:');
    console.log(`   Threat Agent: ${threatLoaded ? '✅ LOADED' : '❌ NOT LOADED'}`);
    console.log(`   Fact Agent:   ${factLoaded ? '✅ LOADED' : '❌ NOT LOADED'}`);
    console.log(`   AI Agent:     ${aiLoaded ? '✅ LOADED' : '❌ NOT LOADED'}`);
    console.log(`   Vocabulary:   ${vocabSize} tokens`);

    const hasModels = threatLoaded && factLoaded && aiLoaded;

    let threatScore = 0;
    let factScore = 0.5;
    let aiScore = 0;
    let modelUsed = 'Heuristic-Fallback';

    if (hasModels) {
      console.log('\\n🧠 RUNNING ONNX INFERENCE...');
      modelUsed = 'ONNX-Neural-Ensemble-V1';

      try {
        // Threat Detection (using calibrated class index)
        console.log('   [1/3] Threat Agent...');
        threatScore = await this.onnxService.runInference(
          this.onnxService.threatSession!,
          text,
          'threat'
        );
        console.log(`         Result: ${(threatScore * 100).toFixed(2)}%`);

        // Fact Checking (misinfo detection, inverted for trust score)
        console.log('   [2/3] Fact Agent...');
        const misinfoScore = await this.onnxService.runInference(
          this.onnxService.factSession!,
          text,
          'fact'
        );
        factScore = 1 - misinfoScore; // Invert: low misinfo = high trust
        console.log(`         Misinfo: ${(misinfoScore * 100).toFixed(2)}% → Trust: ${(factScore * 100).toFixed(2)}%`);

        // AI Detection (using calibrated class index)
        console.log('   [3/3] AI Agent...');
        aiScore = await this.onnxService.runInference(
          this.onnxService.aiSession!,
          text,
          'ai'
        );
        console.log(`         Result: ${(aiScore * 100).toFixed(2)}%`);

      } catch (error) {
        console.error('❌ ONNX INFERENCE FAILED:', error);
        console.log('⚠️ Falling back to heuristics...');
        modelUsed = `Heuristic (Error: ${error.message})`;
        const fallback = this.heuristicAnalysis(text);
        threatScore = fallback.threatScore;
        factScore = fallback.factScore;
        aiScore = fallback.aiScore;
      }
    } else {
      console.log('\n⚠️ MODELS NOT LOADED - Using Heuristic Analysis');
      const fallback = this.heuristicAnalysis(text);
      threatScore = fallback.threatScore;
      factScore = fallback.factScore;
      aiScore = fallback.aiScore;
    }

    // ALWAYS apply heuristic boost for obvious scams (even when ONNX models are used)
    console.log('\n🔍 APPLYING KEYWORD BOOST CHECK...');
    const heuristicBoost = this.heuristicAnalysis(text);
    if (heuristicBoost.threatScore > threatScore) {
      console.log(`   ⚡ Boosting threat score from ${(threatScore * 100).toFixed(0)}% to ${(heuristicBoost.threatScore * 100).toFixed(0)}%`);
      threatScore = heuristicBoost.threatScore;
      modelUsed += ' + Heuristic-Boost';
    }

    // ALSO boost factuality if heuristic says text is factual (no misinfo keywords)
    if (heuristicBoost.factScore > factScore) {
      console.log(`   📊 Boosting fact score from ${(factScore * 100).toFixed(0)}% to ${(heuristicBoost.factScore * 100).toFixed(0)}%`);
      factScore = heuristicBoost.factScore;
    }

    // Combined Risk Score
    const riskScore = threatScore * 0.5 + (1 - factScore) * 0.3 + aiScore * 0.2;

    // Determine verdict
    let verdict = 'Safe';
    if (riskScore > 0.7) verdict = 'CRITICAL THREAT';
    else if (riskScore > 0.5) verdict = 'High Risk';
    else if (riskScore > 0.3) verdict = 'Moderate Risk';
    else if (riskScore > 0.15) verdict = 'Low Risk';

    // Run additional detectors
    const category = this.classifierService.categorize(text, riskScore);
    const emotions = this.emotionService.detect(text);
    const entities = this.entityService.extract(text);
    const topics = this.classifierService.getRelatedTopics(text);

    // Run NEW detectors (LLM & Misinformation)
    console.log('\n🤖 RUNNING NEW DETECTORS...');
    const llmResult = await this.llmDetector.detect(text);
    const misinfoResult = await this.misinfoDetector.detect(text);
    console.log(`   LLM Score:     ${(llmResult.score * 100).toFixed(2)}% (${llmResult.label})`);
    console.log(`   Misinfo Score: ${(misinfoResult.score * 100).toFixed(2)}% (${misinfoResult.label})`);

    console.log('\n📈 FINAL RESULTS:');
    console.log(`   Threat Score: ${(threatScore * 100).toFixed(2)}%`);
    console.log(`   Fact Score:   ${(factScore * 100).toFixed(2)}%`);
    console.log(`   AI Score:     ${(aiScore * 100).toFixed(2)}%`);
    console.log(`   LLM Score:    ${(llmResult.score * 100).toFixed(2)}%`);
    console.log(`   Misinfo:      ${(misinfoResult.score * 100).toFixed(2)}%`);
    console.log(`   Risk Score:   ${(riskScore * 100).toFixed(2)}%`);
    console.log(`   Verdict:      ${verdict}`);
    console.log(`   Category:     ${category}`);
    console.log(`   Model Used:   ${modelUsed}`);
    console.log('='.repeat(60) + '\n');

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
    console.log('   Running keyword-based heuristic analysis...');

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
        console.log(`      🚨 Found SCAM PHRASE: "${phrase}" (+0.35)`);
      }
    }

    // Check high-threat keywords (0.2 each)
    for (const kw of highThreatKeywords) {
      if (lowerText.includes(kw)) {
        threatScore += 0.2;
        console.log(`      Found high-threat keyword: "${kw}" (+0.2)`);
      }
    }

    // Check scam keywords (0.15 each)
    for (const kw of scamKeywords) {
      if (lowerText.includes(kw)) {
        threatScore += 0.15;
        console.log(`      Found scam keyword: "${kw}" (+0.15)`);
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

    console.log(`   Heuristic Results: Threat=${(threatScore * 100).toFixed(0)}%, Fact=${(factScore * 100).toFixed(0)}%, AI=${(aiScore * 100).toFixed(0)}%`);

    return { threatScore, factScore, aiScore };
  }
}
