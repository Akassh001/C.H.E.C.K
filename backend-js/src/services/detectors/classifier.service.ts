import { Injectable } from '@nestjs/common';

/**
 * ThreatClassifier - Categorizes threats based on keyword heuristics
 * Migrated from Python: app/detectors/classifier.py
 */
@Injectable()
export class ClassifierService {
  private categories: Record<string, string[]> = {
    'Violence/Hate': [
      'kill', 'attack', 'bomb', 'destroy', 'death', 'murder', 'blood', 'gun', 'terror',
      'fight', 'hurt', 'die', 'slaughter', 'explode', 'weapon', 'shoot'
    ],
    'Scam/Phishing': [
      'free', 'click', 'claim', 'won', 'prize', 'urgent', 'password', 'bank', 'verify',
      'gift', 'limited time', 'exclusive offer', 'bitcoin', 'investment', 'profit',
      'wallet', 'account', 'login', 'contest', 'giveaway'
    ],
    'Propaganda/Fake News': [
      'fake', 'lie', 'truth about', 'conspiracy', 'agenda', 'hoax', 'matrix',
      'government secret', 'leaked', 'coverup', 'sheep', 'wake up', 'censored'
    ],
    'Political': [
      'vote', 'election', 'campaign', 'senate', 'congress', 'president', 'policy',
      'democracy', 'regime', 'party', 'ballot', 'candidate'
    ]
  };

  categorize(text: string, riskScore: number): string {
    if (riskScore <= 0.4) return 'Safe';

    const textLower = text.toLowerCase();

    for (const [category, keywords] of Object.entries(this.categories)) {
      if (keywords.some(keyword => textLower.includes(keyword))) {
        return category;
      }
    }

    if (riskScore > 0.8) return 'Toxic/Spam (Uncategorized)';
    if (riskScore > 0.6) return 'Suspicious';
    return 'Low Risk';
  }

  getRelatedTopics(text: string): string[] {
    const textLower = text.toLowerCase();
    const topics: string[] = [];

    for (const keywords of Object.values(this.categories)) {
      const found = keywords.filter(k => textLower.includes(k));
      topics.push(...found);
    }

    // Deduplicate and limit
    return [...new Set(topics)].slice(0, 5);
  }
}
