import { Injectable, Logger } from '@nestjs/common';

/**
 * Advanced Stylometric Analysis Service
 * Extracts "Linguistic DNA" from text to identify authorship patterns
 */

export interface StylometricProfile {
  linguistic_dna: string;
  complexity_metrics: {
    type_token_ratio: number;
    avg_sentence_length: number;
    sentence_length_variance: number;
    avg_word_length: number;
    word_length_variance: number;
    lexical_diversity: number;
  };
  function_word_signature: {
    [key: string]: number;
  };
  entropic_score: number;
  likely_source: string;
  confidence: number;
  model_fingerprint?: {
    architecture: string;
    generation: string;
    probability: number;
  };
}

@Injectable()
export class StylometryService {
  private readonly logger = new Logger(StylometryService.name);

  // Common function words used for stylometric fingerprinting
  private readonly functionWords = [
    'the', 'of', 'and', 'to', 'a', 'in', 'that', 'is', 'was', 'for',
    'on', 'with', 'as', 'by', 'at', 'from', 'it', 'be', 'this', 'which'
  ];

  // Known LLM stylometric signatures
  private readonly llmSignatures = {
    'GPT-4': {
      avgSentenceLength: [18, 24],
      ttr: [0.65, 0.75],
      entropyRange: [0.75, 0.85],
      markers: ['it\'s important to note', 'it\'s worth mentioning', 'generally speaking']
    },
    'GPT-3.5': {
      avgSentenceLength: [15, 20],
      ttr: [0.60, 0.70],
      entropyRange: [0.70, 0.80],
      markers: ['in summary', 'in conclusion', 'here are some']
    },
    'Claude-3': {
      avgSentenceLength: [20, 26],
      ttr: [0.68, 0.78],
      entropyRange: [0.72, 0.82],
      markers: ['i should note', 'it\'s worth noting', 'i\'d be happy to']
    },
    'Llama-3': {
      avgSentenceLength: [16, 22],
      ttr: [0.62, 0.72],
      entropyRange: [0.68, 0.78],
      markers: ['here\'s a', 'let me provide', 'to answer your question']
    },
    'Human-Extremist': {
      avgSentenceLength: [10, 16],
      ttr: [0.45, 0.60],
      entropyRange: [0.50, 0.65],
      markers: ['wake up', 'they want', 'the truth is', 'they don\'t want you to know']
    },
    'Human-Academic': {
      avgSentenceLength: [22, 30],
      ttr: [0.75, 0.85],
      entropyRange: [0.78, 0.88],
      markers: ['furthermore', 'consequently', 'thus', 'moreover']
    }
  };

  /**
   * Perform comprehensive stylometric analysis
   */
  async analyze(text: string): Promise<StylometricProfile> {
    const words = this.tokenizeWords(text);
    const sentences = this.tokenizeSentences(text);

    // Calculate complexity metrics
    const complexityMetrics = this.calculateComplexityMetrics(words, sentences);

    // Analyze function word distribution
    const functionWordSignature = this.analyzeFunctionWords(words);

    // Calculate entropy (text predictability)
    const entropicScore = this.calculateEntropy(words);

    // Generate linguistic DNA hash
    const linguistic_dna = this.generateDNA(complexityMetrics, functionWordSignature, entropicScore);

    // Identify likely source
    const attribution = this.attributeSource(complexityMetrics, entropicScore, text);

    return {
      linguistic_dna,
      complexity_metrics: complexityMetrics,
      function_word_signature: functionWordSignature,
      entropic_score: entropicScore,
      likely_source: attribution.source,
      confidence: attribution.confidence,
      model_fingerprint: attribution.fingerprint
    };
  }

  /**
   * Tokenize text into words
   */
  private tokenizeWords(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 0);
  }

  /**
   * Tokenize text into sentences
   */
  private tokenizeSentences(text: string): string[] {
    return text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  /**
   * Calculate advanced complexity metrics
   */
  private calculateComplexityMetrics(words: string[], sentences: string[]) {
    const uniqueWords = new Set(words);
    const type_token_ratio = uniqueWords.size / (words.length || 1);

    const sentenceLengths = sentences.map(s => s.split(/\s+/).length);
    const avg_sentence_length = sentenceLengths.reduce((a, b) => a + b, 0) / (sentenceLengths.length || 1);

    const sentenceLengthVariance = this.calculateVariance(sentenceLengths, avg_sentence_length);

    const wordLengths = words.map(w => w.length);
    const avg_word_length = wordLengths.reduce((a, b) => a + b, 0) / (words.length || 1);

    const word_length_variance = this.calculateVariance(wordLengths, avg_word_length);

    // Lexical diversity (Yule's K measure approximation)
    const lexical_diversity = this.calculateLexicalDiversity(words);

    return {
      type_token_ratio: Math.round(type_token_ratio * 1000) / 1000,
      avg_sentence_length: Math.round(avg_sentence_length * 10) / 10,
      sentence_length_variance: Math.round(sentenceLengthVariance * 10) / 10,
      avg_word_length: Math.round(avg_word_length * 10) / 10,
      word_length_variance: Math.round(word_length_variance * 100) / 100,
      lexical_diversity: Math.round(lexical_diversity * 1000) / 1000
    };
  }

  /**
   * Calculate variance
   */
  private calculateVariance(values: number[], mean: number): number {
    if (values.length === 0) return 0;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  /**
   * Calculate lexical diversity (simplified Yule's K)
   */
  private calculateLexicalDiversity(words: string[]): number {
    const freq = new Map<string, number>();
    words.forEach(w => freq.set(w, (freq.get(w) || 0) + 1));

    const freqOfFreq = new Map<number, number>();
    freq.forEach(count => {
      freqOfFreq.set(count, (freqOfFreq.get(count) || 0) + 1);
    });

    let sum = 0;
    freqOfFreq.forEach((Vi, i) => {
      sum += i * i * Vi;
    });

    const N = words.length;
    return N > 0 ? 10000 * (sum - N) / (N * N) : 0;
  }

  /**
   * Analyze function word distribution
   */
  private analyzeFunctionWords(words: string[]): { [key: string]: number } {
    const total = words.length || 1;
    const signature: { [key: string]: number } = {};

    this.functionWords.forEach(fw => {
      const count = words.filter(w => w === fw).length;
      signature[fw] = Math.round((count / total) * 10000) / 10000;
    });

    return signature;
  }

  /**
   * Calculate Shannon entropy (text predictability)
   */
  private calculateEntropy(words: string[]): number {
    const freq = new Map<string, number>();
    words.forEach(w => freq.set(w, (freq.get(w) || 0) + 1));

    let entropy = 0;
    const total = words.length;

    freq.forEach(count => {
      const p = count / total;
      entropy -= p * Math.log2(p);
    });

    // Normalize to 0-1 range (typical max entropy ~10-12 for natural text)
    return Math.min(1, Math.round((entropy / 12) * 1000) / 1000);
  }

  /**
   * Generate unique DNA hash from stylometric features
   */
  private generateDNA(complexity: any, funcWords: any, entropy: number): string {
    const features = [
      complexity.type_token_ratio.toFixed(2),
      complexity.avg_sentence_length.toFixed(1),
      complexity.lexical_diversity.toFixed(2),
      entropy.toFixed(2)
    ].join('-');

    const hash = Buffer.from(features).toString('base64').substring(0, 16);
    return `DNA-${hash}`;
  }

  /**
   * Attribution: Identify likely source (LLM vs Human)
   */
  private attributeSource(
    metrics: any,
    entropy: number,
    text: string
  ): { source: string; confidence: number; fingerprint?: any } {
    let bestMatch = { source: 'Unknown', confidence: 0, fingerprint: undefined };

    Object.entries(this.llmSignatures).forEach(([model, signature]) => {
      let score = 0;
      let checks = 0;

      // Check sentence length
      if (metrics.avg_sentence_length >= signature.avgSentenceLength[0] &&
        metrics.avg_sentence_length <= signature.avgSentenceLength[1]) {
        score += 0.3;
      }
      checks++;

      // Check TTR
      if (metrics.type_token_ratio >= signature.ttr[0] &&
        metrics.type_token_ratio <= signature.ttr[1]) {
        score += 0.3;
      }
      checks++;

      // Check entropy
      if (entropy >= signature.entropyRange[0] &&
        entropy <= signature.entropyRange[1]) {
        score += 0.2;
      }
      checks++;

      // Check for characteristic markers
      const lowerText = text.toLowerCase();
      const markerMatches = signature.markers.filter(m => lowerText.includes(m)).length;
      if (markerMatches > 0) {
        score += 0.2 * (markerMatches / signature.markers.length);
      }
      checks++;

      const confidence = score;

      if (confidence > bestMatch.confidence) {
        bestMatch = {
          source: model,
          confidence: Math.round(confidence * 1000) / 1000,
          fingerprint: {
            architecture: model.includes('GPT') ? 'Transformer (GPT)' :
              model.includes('Claude') ? 'Constitutional AI' :
                model.includes('Llama') ? 'Llama Architecture' : 'Human',
            generation: model.includes('4') ? 'Latest Gen' :
              model.includes('3') ? 'Current Gen' : 'Previous Gen',
            probability: confidence
          }
        };
      }
    });

    // If confidence is too low, mark as uncertain
    if (bestMatch.confidence < 0.4) {
      bestMatch.source = 'Uncertain (Possible Human or Unknown LLM)';
      bestMatch.fingerprint = undefined;
    }

    return bestMatch;
  }
}
