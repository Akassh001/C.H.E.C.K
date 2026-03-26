import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface ThreatSignature {
  id: string;
  hash: string;
  text_snippet: string;
  first_seen: string;
  last_seen: string;
  count: number;
  source_channels: string[];
  tags: string[];
}

export interface MatchResult {
  match: boolean;
  type: 'EXACT' | 'FUZZY' | 'NONE';
  signature?: ThreatSignature;
  similarity?: number; // 0-1
}

@Injectable()
export class ShadowIdService implements OnModuleInit {
  private readonly logger = new Logger(ShadowIdService.name);
  private signatures: Map<string, ThreatSignature> = new Map();
  private readonly dbPath = path.resolve(process.cwd(), 'shadow_db.json');

  onModuleInit() {
    this.loadDatabase();
  }

  /**
   * Core Method: Check if text matches known threats
   */
  checkRecidivism(text: string): MatchResult {
    const hash = this.generateHash(text);

    // 1. EXACT MATCH (O(1) Lookup)
    if (this.signatures.has(hash)) {
      const sig = this.signatures.get(hash)!;
      this.updateSignature(sig); // Increment count
      return { match: true, type: 'EXACT', signature: sig, similarity: 1.0 };
    }

    // 2. FUZZY MATCH (Levenshtein checks on recent/high-value targets)
    // Optimization: Only check against signatures with similar length (+/- 20%)
    const candidates = Array.from(this.signatures.values()).filter(s =>
      Math.abs(s.text_snippet.length - text.length) < (text.length * 0.2)
    );

    for (const sig of candidates) {
      const similarity = this.calculateSimilarity(text, sig.text_snippet);
      if (similarity > 0.90) { // 90% threshold for fuzzy match
        this.updateSignature(sig); // Increment count even on fuzzy match (treat as same threat variant)
        return { match: true, type: 'FUZZY', signature: sig, similarity };
      }
    }

    return { match: false, type: 'NONE' };
  }

  /**
   * Register a new threat signature
   */
  registerThreat(text: string, channel: string, tags: string[] = []): ThreatSignature {
    const hash = this.generateHash(text);

    // Check if exists first (double check)
    if (this.signatures.has(hash)) {
      return this.signatures.get(hash)!;
    }

    const newSig: ThreatSignature = {
      id: `THREAT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      hash,
      text_snippet: text, // In prod, maybe store only snippet if text is huge
      first_seen: new Date().toISOString(),
      last_seen: new Date().toISOString(),
      count: 1,
      source_channels: [channel],
      tags
    };

    this.signatures.set(hash, newSig);
    this.saveDatabase();
    this.logger.log(`[ShadowID] New Threat Registered: ${newSig.id}`);

    return newSig;
  }

  // ================= PRIVATE HELPERS =================

  private generateHash(text: string): string {
    // Normalize text: remove extra whitespace, lowercase
    const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }

  private updateSignature(sig: ThreatSignature) {
    sig.count++;
    sig.last_seen = new Date().toISOString();
    this.saveDatabase();
  }

  private loadDatabase() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const data = fs.readFileSync(this.dbPath, 'utf8');
        const json = JSON.parse(data);
        if (Array.isArray(json)) {
          json.forEach(s => this.signatures.set(s.hash, s));
        }
        this.logger.log(`[ShadowID] Database Loaded: ${this.signatures.size} signatures`);
      }
    } catch (e) {
      this.logger.error(`Failed to load ShadowDB: ${e.message}`);
    }
  }

  private saveDatabase() {
    try {
      const data = JSON.stringify(Array.from(this.signatures.values()), null, 2);
      fs.writeFileSync(this.dbPath, data);
    } catch (e) {
      this.logger.error(`Failed to save ShadowDB: ${e.message}`);
    }
  }

  /**
   * Calculate string similarity (0-1) using Levenshtein distance
   */
  private calculateSimilarity(s1: string, s2: string): number {
    const longer = s1.length > s2.length ? s1 : s2;
    const shorter = s1.length > s2.length ? s2 : s1;
    const longerLength = longer.length;

    if (longerLength === 0) return 1.0;

    const distance = this.levenshteinDistance(longer, shorter);
    return (longerLength - distance) / longerLength;
  }

  private levenshteinDistance(s1: string, s2: string): number {
    const costs: number[] = [];
    for (let i = 0; i <= s1.length; i++) {
      let lastValue = i;
      for (let j = 0; j <= s2.length; j++) {
        if (i === 0) {
          costs[j] = j;
        } else {
          if (j > 0) {
            let newValue = costs[j - 1];
            if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
              newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
            }
            costs[j - 1] = lastValue;
            lastValue = newValue;
          }
        }
      }
      if (i > 0) costs[s2.length] = lastValue;
    }
    return costs[s2.length];
  }
}
