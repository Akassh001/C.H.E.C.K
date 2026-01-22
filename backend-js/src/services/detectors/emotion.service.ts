import { Injectable } from '@nestjs/common';

/**
 * EmotionDetector - Detects emotional signatures in text
 * Migrated from Python: app/detectors/emotion.py
 */
@Injectable()
export class EmotionService {
  private keywords: Record<string, string[]> = {
    anger: ['hate', 'kill', 'fail', 'stupid', 'idiot', 'destroy', 'attack', 'rage', 'furious', 'enemy'],
    fear: ['scared', 'afraid', 'danger', 'bioweapon', 'nuclear', 'threat', 'warning', 'deadly', 'panic', 'run'],
    joy: ['win', 'success', 'great', 'good', 'happy', 'love', 'victory', 'safe', 'secure', 'profit'],
    sadness: ['loss', 'dead', 'fail', 'poor', 'sad', 'grief', 'tear', 'cry', 'victim', 'hurt']
  };

  detect(text: string): Record<string, number> {
    const textLower = text.toLowerCase();
    const scores: Record<string, number> = { anger: 0, fear: 0, joy: 0, sadness: 0 };

    let totalHits = 0;

    for (const [emotion, keywords] of Object.entries(this.keywords)) {
      for (const kw of keywords) {
        if (textLower.includes(kw)) {
          scores[emotion] += 1;
          totalHits += 1;
        }
      }
    }

    // Normalize
    if (totalHits > 0) {
      for (const key of Object.keys(scores)) {
        scores[key] = Math.round((scores[key] / totalHits) * 100) / 100;
      }
    }

    return scores;
  }

  getDominantEmotion(text: string): string {
    const scores = this.detect(text);
    let maxScore = 0;
    let dominant = 'neutral';

    for (const [emotion, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        dominant = emotion;
      }
    }

    return dominant;
  }
}
