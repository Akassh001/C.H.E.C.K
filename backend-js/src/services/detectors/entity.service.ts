import { Injectable } from '@nestjs/common';

export interface EntityMatch {
  entity: string;
  type: string;
  confidence: number;
  context?: string;
  metadata?: any;
}

export interface EntityExtractionResult {
  all: string[];
  categorized: Record<string, string[]>;
  detailed: EntityMatch[];
  ips: string[];
  urls: string[];
  emails: string[];
  phones: string[];
  cryptoAddresses: string[];
  hashes: string[];
  cves: string[];
  socialHandles: string[];
  relationships: Array<{ subject: string; predicate: string; object: string }>;
}

/**
 * Enhanced EntityExtractor - Comprehensive named entity extraction
 * with pattern matching and relationship detection
 */
@Injectable()
export class EntityService {
  private knowledgeBase: Record<string, string[]> = {
    PERSON: [
      'Biden', 'Trump', 'Putin', 'Zelenskyy', 'Macron', 'Scholz', 'Xi Jinping', 'Modi',
      'Elon Musk', 'Zuckerberg', 'Netanyahu', 'Sunak', 'Trudeau', 'Kim Jong Un',
      'Erdogan', 'MBS', 'Pope Francis', 'Khamenei', 'Lula', 'Bolsonaro'
    ],
    ORG: [
      'NATO', 'EU', 'UN', 'United Nations', 'WHO', 'IMF', 'World Bank', 'WTO',
      'Apple', 'Google', 'Microsoft', 'Meta', 'Amazon', 'OpenAI', 'Tesla', 'SpaceX',
      'CNN', 'BBC', 'Fox News', 'Reuters', 'Al Jazeera', 'RT',
      'Hamas', 'Hezbollah', 'ISIS', 'Al-Qaeda', 'Taliban', 'IDF', 'CIA', 'FBI', 'NSA', 'MI6', 'Mossad',
      'Anonymous', 'LulzSec', 'Lazarus Group', 'APT28', 'APT29', 'Cozy Bear', 'Fancy Bear'
    ],
    GPE: [
      'USA', 'US', 'United States', 'America', 'Russia', 'Ukraine', 'China', 'Taiwan',
      'Israel', 'Gaza', 'Palestine', 'Iran', 'Iraq', 'Syria', 'Afghanistan', 'Pakistan',
      'North Korea', 'DPRK', 'South Korea', 'Japan', 'India', 'Turkey', 'Saudi Arabia',
      'London', 'Washington', 'Kyiv', 'Moscow', 'Beijing', 'Brussels', 'Paris', 'Berlin', 'Tehran',
      'Damascus', 'Baghdad', 'Kabul', 'Islamabad', 'Pyongyang', 'Seoul', 'Tokyo', 'New Delhi'
    ],
    MALWARE: [
      'Stuxnet', 'WannaCry', 'NotPetya', 'Mirai', 'Zeus', 'Emotet', 'TrickBot', 'Ryuk',
      'DarkSide', 'REvil', 'Conti', 'LockBit', 'BlackCat', 'Pegasus', 'FinFisher'
    ],
    WEAPON: [
      'AK-47', 'M16', 'RPG', 'IED', 'drone', 'missile', 'nuclear', 'chemical weapon',
      'biological weapon', 'Kalashnikov', 'explosives', 'bomb', 'Javelin', 'HIMARS',
      'S-300', 'S-400', 'Patriot', 'THAAD', 'Tomahawk'
    ],
    CRYPTOCURRENCY: [
      'Bitcoin', 'BTC', 'Ethereum', 'ETH', 'Monero', 'XMR', 'Tether', 'USDT',
      'cryptocurrency', 'crypto wallet', 'blockchain'
    ]
  };

  // Relationship predicates for simple extraction
  private relationshipPatterns = [
    { pattern: /(\w+)\s+attacked\s+(\w+)/gi, predicate: 'attacked' },
    { pattern: /(\w+)\s+threatened\s+(\w+)/gi, predicate: 'threatened' },
    { pattern: /(\w+)\s+met\s+with\s+(\w+)/gi, predicate: 'met_with' },
    { pattern: /(\w+)\s+supported\s+(\w+)/gi, predicate: 'supported' },
    { pattern: /(\w+)\s+condemned\s+(\w+)/gi, predicate: 'condemned' },
    { pattern: /(\w+)\s+sanctioned\s+(\w+)/gi, predicate: 'sanctioned' },
  ];

  extract(text: string): { all: string[]; categorized: Record<string, string[]> } {
    const foundEntities = new Set<string>();
    const categorized: Record<string, string[]> = {
      PERSON: [], ORG: [], GPE: [], MALWARE: [], WEAPON: [], CRYPTOCURRENCY: [], UNKNOWN: []
    };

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

  /**
   * Enhanced extraction with detailed metadata
   */
  extractDetailed(text: string): EntityExtractionResult {
    const entities: EntityMatch[] = [];
    const foundEntities = new Set<string>();
    const categorized: Record<string, string[]> = {
      PERSON: [], ORG: [], GPE: [], MALWARE: [], WEAPON: [], CRYPTOCURRENCY: [], UNKNOWN: []
    };

    // Extract knowledge base entities
    for (const [category, terms] of Object.entries(this.knowledgeBase)) {
      for (const term of terms) {
        const regex = term.length <= 3
          ? new RegExp(`\\b${this.escapeRegex(term)}\\b`, 'gi')
          : new RegExp(this.escapeRegex(term), 'gi');

        let match;
        while ((match = regex.exec(text)) !== null) {
          const context = this.extractContext(text, match.index, term.length);

          foundEntities.add(term);
          if (!categorized[category].includes(term)) {
            categorized[category].push(term);
          }

          entities.push({
            entity: term,
            type: category,
            confidence: 0.95,
            context,
            metadata: { position: match.index }
          });
        }
      }
    }

    // Extract pattern-based entities
    const ips = this.extractIPs(text);
    const urls = this.extractURLs(text);
    const emails = this.extractEmails(text);
    const phones = this.extractPhones(text);
    const cryptoAddresses = this.extractCryptoAddresses(text);
    const hashes = this.extractHashes(text);
    const cves = this.extractCVEs(text);
    const socialHandles = this.extractSocialHandles(text);

    // Add pattern-based entities to detailed results
    ips.forEach(ip => {
      entities.push({ entity: ip, type: 'IP_ADDRESS', confidence: 1.0 });
      foundEntities.add(ip);
    });

    urls.forEach(url => {
      entities.push({ entity: url, type: 'URL', confidence: 1.0 });
      foundEntities.add(url);
    });

    cryptoAddresses.forEach(addr => {
      entities.push({ entity: addr, type: 'CRYPTO_ADDRESS', confidence: 0.9 });
      foundEntities.add(addr);
    });

    // Extract relationships
    const relationships = this.extractRelationships(text);

    return {
      all: Array.from(foundEntities).sort(),
      categorized,
      detailed: entities,
      ips,
      urls,
      emails,
      phones,
      cryptoAddresses,
      hashes,
      cves,
      socialHandles,
      relationships
    };
  }

  extractIPs(text: string): string[] {
    const ipRegex = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
    const matches = text.match(ipRegex);
    return matches ? [...new Set(matches)] : [];
  }

  extractURLs(text: string): string[] {
    const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
    const matches = text.match(urlRegex);
    return matches ? [...new Set(matches)] : [];
  }

  extractEmails(text: string): string[] {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const matches = text.match(emailRegex);
    return matches ? [...new Set(matches)] : [];
  }

  extractPhones(text: string): string[] {
    // Matches international formats: +1-234-567-8900, (123) 456-7890, etc.
    const phoneRegex = /(\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
    const matches = text.match(phoneRegex);
    return matches ? [...new Set(matches)] : [];
  }

  extractCryptoAddresses(text: string): string[] {
    const addresses: string[] = [];

    // Bitcoin (legacy): 26-35 chars, starts with 1 or 3
    const btcRegex = /\b[13][a-km-zA-HJ-NP-Z1-9]{25,34}\b/g;
    const btcMatches = text.match(btcRegex);
    if (btcMatches) addresses.push(...btcMatches);

    // Ethereum: 42 chars, starts with 0x
    const ethRegex = /\b0x[a-fA-F0-9]{40}\b/g;
    const ethMatches = text.match(ethRegex);
    if (ethMatches) addresses.push(...ethMatches);

    return [...new Set(addresses)];
  }

  extractHashes(text: string): string[] {
    const hashes: string[] = [];

    // MD5: 32 hex chars
    const md5Regex = /\b[a-fA-F0-9]{32}\b/g;
    const md5Matches = text.match(md5Regex);
    if (md5Matches) hashes.push(...md5Matches);

    // SHA256: 64 hex chars
    const sha256Regex = /\b[a-fA-F0-9]{64}\b/g;
    const sha256Matches = text.match(sha256Regex);
    if (sha256Matches) hashes.push(...sha256Matches);

    return [...new Set(hashes)];
  }

  extractCVEs(text: string): string[] {
    // CVE format: CVE-YYYY-NNNN+
    const cveRegex = /CVE-\d{4}-\d{4,}/gi;
    const matches = text.match(cveRegex);
    return matches ? [...new Set(matches)] : [];
  }

  extractSocialHandles(text: string): string[] {
    const handles: string[] = [];

    // Twitter/X handles: @username
    const twitterRegex = /@[a-zA-Z0-9_]{1,15}\b/g;
    const twitterMatches = text.match(twitterRegex);
    if (twitterMatches) handles.push(...twitterMatches);

    // Telegram handles: @username
    const telegramRegex = /t\.me\/[a-zA-Z0-9_]{5,32}/g;
    const telegramMatches = text.match(telegramRegex);
    if (telegramMatches) handles.push(...telegramMatches);

    return [...new Set(handles)];
  }

  /**
   * Extract simple subject-predicate-object relationships
   */
  extractRelationships(text: string): Array<{ subject: string; predicate: string; object: string }> {
    const relationships: Array<{ subject: string; predicate: string; object: string }> = [];

    for (const { pattern, predicate } of this.relationshipPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        if (match[1] && match[2]) {
          relationships.push({
            subject: match[1],
            predicate,
            object: match[2]
          });
        }
      }
    }

    return relationships;
  }

  /**
   * Extract surrounding context for an entity
   */
  private extractContext(text: string, index: number, length: number, contextSize: number = 50): string {
    const start = Math.max(0, index - contextSize);
    const end = Math.min(text.length, index + length + contextSize);
    return '...' + text.substring(start, end) + '...';
  }

  /**
   * Escape special regex characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
