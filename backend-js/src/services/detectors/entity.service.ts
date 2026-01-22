import { Injectable } from '@nestjs/common';

/**
 * EntityExtractor - Extracts named entities from text
 * Migrated from Python: app/detectors/entity_extractor.py
 */
@Injectable()
export class EntityService {
  private knowledgeBase: Record<string, string[]> = {
    PERSON: [
      'Biden', 'Trump', 'Putin', 'Zelenskyy', 'Macron', 'Scholz', 'Xi Jinping', 'Modi',
      'Elon Musk', 'Zuckerberg', 'Netanyahu', 'Sunak', 'Trudeau'
    ],
    ORG: [
      'NATO', 'EU', 'UN', 'United Nations', 'WHO', 'IMF', 'World Bank',
      'Apple', 'Google', 'Microsoft', 'Meta', 'Amazon', 'OpenAI',
      'CNN', 'BBC', 'Fox News', 'Reuters', 'Hamas', 'IDF', 'CIA', 'FBI'
    ],
    GPE: [
      'USA', 'US', 'United States', 'America', 'Russia', 'Ukraine', 'China', 'Taiwan',
      'Israel', 'Gaza', 'Palestine', 'Iran', 'Iraq', 'Syria', 'London', 'Washington',
      'Kyiv', 'Moscow', 'Beijing', 'Brussels', 'Paris', 'Berlin', 'Tehran'
    ]
  };

  extract(text: string): { all: string[]; categorized: Record<string, string[]> } {
    const foundEntities = new Set<string>();
    const categorized: Record<string, string[]> = { PERSON: [], ORG: [], GPE: [], UNKNOWN: [] };

    for (const [category, terms] of Object.entries(this.knowledgeBase)) {
      for (const term of terms) {
        if (text.includes(term)) {
          // For short acronyms, check word boundaries
          if (term.length <= 3) {
            const regex = new RegExp(`\\b${term}\\b`);
            if (!regex.test(text)) continue;
          }

          foundEntities.add(term);
          categorized[category].push(term);
        }
      }
    }

    return {
      all: [...foundEntities].sort(),
      categorized
    };
  }

  extractIPs(text: string): string[] {
    const ipRegex = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
    const matches = text.match(ipRegex);
    return matches || [];
  }

  extractURLs(text: string): string[] {
    const urlRegex = /https?:\/\/[^\s<>\"{}|\\\^`\[\]]+/gi;
    const matches = text.match(urlRegex);
    return matches || [];
  }

  extractEmails(text: string): string[] {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const matches = text.match(emailRegex);
    return matches || [];
  }
}
