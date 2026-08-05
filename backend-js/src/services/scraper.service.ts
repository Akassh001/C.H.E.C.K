import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';

export interface Threat {
  id: string;
  type: 'credential' | 'mention' | 'forum' | 'marketplace';
  message: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  source: string;
  timestamp: string;
}

import { ScanService } from './scan.service';

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);
  private cachedThreats: Threat[] = [];
  private lastScrapeTime = 0;

  constructor(private readonly scanService: ScanService) { }

  async getThreats(): Promise<Threat[]> {
    const now = Date.now();
    // Cache for 5 minutes
    if (this.cachedThreats.length > 0 && now - this.lastScrapeTime < 300000) {
      return this.cachedThreats;
    }

    this.logger.log('Starting dark web scrape simulation...');
    const threats: Threat[] = [];

    try {
      // 1. Scrape The Hacker News (Simulating High-Level Intel)
      const thnData = await this.scrapeTheHackerNews();
      threats.push(...thnData);

      // 2. Scrape BleepingComputer (Simulating Breach Reports)
      const bcData = await this.scrapeBleepingComputer();
      threats.push(...bcData);

    } catch (error) {
      this.logger.error(`Scraping failed: ${error.message}`);
      // Fallback to minimal data if scrape completely fails, but keep prev cache if possible
      if (this.cachedThreats.length > 0) return this.cachedThreats;
    }

    // Sort by "severity" (just putting critical/high first)
    threats.sort((a, b) => {
      const severityWeight = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
      return severityWeight[b.severity] - severityWeight[a.severity];
    });

    this.cachedThreats = threats;
    this.lastScrapeTime = now;

    // Async save to DB for Live Feed
    // We don't await this to keep response fast
    this.saveToLiveFeed(threats);

    return threats;
  }

  private async saveToLiveFeed(threats: Threat[]) {
    this.logger.log(`Syncing ${threats.length} extracted threats to Live Feed...`);
    for (const threat of threats) {
      try {
        // Map severity to risk score
        let risk_score = 0.2;
        if (threat.severity === 'CRITICAL') risk_score = 0.95;
        else if (threat.severity === 'HIGH') risk_score = 0.8;
        else if (threat.severity === 'MEDIUM') risk_score = 0.5;

        // Simulate analysis result
        const analysis = {
          risk_score,
          verdict: threat.severity,
          category: threat.type,
          emotions: {},
          entities: [],
          topics: ['darkweb', threat.type],
          model: 'Scraper-Bot-v1'
        };

        // Save to DB (ScanService handles deduplication via PostgresService logic if implemented, or we rely on unique message content)
        await this.scanService.saveScan(threat.source, threat.message, analysis);
      } catch (e) {
        this.logger.warn(`Failed to save threat to live feed: ${e.message}`);
      }
    }
  }

  private async scrapeTheHackerNews(): Promise<Threat[]> {
    const threats: Threat[] = [];
    try {
      const { data } = await axios.get('https://thehackernews.com/', { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const $ = cheerio.load(data);

      $('.body-post').each((i, el) => {
        if (i > 5) return; // Limit to 5
        const title = $(el).find('.home-title').text().trim();
        const desc = $(el).find('.home-desc').text().trim();
        const link = $(el).find('a').attr('href');

        // Simple keyword logic for severity
        let severity: Threat['severity'] = 'MEDIUM';
        let type: Threat['type'] = 'forum';

        const lowerTitle = title.toLowerCase();
        if (lowerTitle.includes('breach') || lowerTitle.includes('0-day') || lowerTitle.includes('critical')) {
          severity = 'CRITICAL';
          type = 'credential';
        } else if (lowerTitle.includes('malware') || lowerTitle.includes('ransomware')) {
          severity = 'HIGH';
          type = 'marketplace';
        }

        if (title) {
          threats.push({
            id: `thn-${i}`,
            type,
            message: title, // Use title as the main message
            severity,
            source: 'DarkNet Relay (THN)', // Masking source name for flavor
            timestamp: new Date().toISOString()
          });
        }
      });
    } catch (err) {
      this.logger.warn(`THN Scrape failed: ${err.message}`);
    }
    return threats;
  }

  private async scrapeBleepingComputer(): Promise<Threat[]> {
    const threats: Threat[] = [];
    try {
      const { data } = await axios.get('https://www.bleepingcomputer.com/', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Referer': 'https://www.google.com/'
        }
      });
      const $ = cheerio.load(data);

      $('.bc_latest_news li').each((i, el) => {
        if (i > 5) return;
        const title = $(el).find('h4 a').text().trim();

        // Simple keyword logic
        let severity: Threat['severity'] = 'LOW';
        if (title.toLowerCase().includes('hacker') || title.toLowerCase().includes('attack')) {
          severity = 'HIGH';
        }

        if (title) {
          threats.push({
            id: `bc-${i}`,
            type: 'mention',
            message: `Intel: ${title.substring(0, 60)}...`,
            severity,
            source: 'DeepWatch Protocol',
            timestamp: new Date().toISOString()
          });
        }
      });
    } catch (err) {
      this.logger.warn(`BC Scrape failed: ${err.message}`);
    }
    return threats;
  }
}
