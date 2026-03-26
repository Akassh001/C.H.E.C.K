import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';
import * as crypto from 'crypto';
import { ThreatService } from './threat.service';
import { ScanService } from './scan.service';
import { GenomeService } from './genome.service';
import { ShadowIdService } from './shadow-id.service';
import { EntityService } from './detectors/entity.service';
import { NexusGateway } from './nexus.gateway';

// =============================================================
// INTERFACES
// =============================================================

export type HuntStatus = 'ACTIVE' | 'COMPLETED' | 'ABORTED' | 'ERROR';
export type PlaybookType = 'OSINT_SWEEP' | 'DISINFO_TRACE' | 'THREAT_ACTOR_PROFILE';

/** A single investigation hop in the hunt tree */
export interface HuntHop {
  id: string;
  depth: number;
  target: string;            // URL or entity being investigated
  target_type: 'url' | 'entity' | 'keyword';
  status: 'pending' | 'scraping' | 'analyzing' | 'complete' | 'skipped' | 'error';
  timestamp_start: string;
  timestamp_end?: string;

  // Scraped content
  scraped_title?: string;
  scraped_text?: string;
  scraped_text_length?: number;

  // ML Analysis results
  threat_score?: number;
  fact_score?: number;
  ai_score?: number;
  verdict?: string;
  category?: string;
  emotions?: Record<string, number>;

  // Entity extraction
  entities?: {
    all: string[];
    ips: string[];
    urls: string[];
    emails: string[];
    cves: string[];
    relationships: Array<{ subject: string; predicate: string; object: string }>;
  };

  // Attribution
  shadow_id?: {
    match: boolean;
    type: string;
    signature_id?: string;
    similarity?: number;
  };

  // Genome
  genome_id?: string;
  dna_string?: string;

  // Decisions
  leads_found: number;
  leads_followed: number;
  skip_reason?: string;
  child_hops: string[];     // IDs of child hops spawned from this one
  error?: string;
}

/** Full hunt investigation */
export interface Hunt {
  id: string;
  status: HuntStatus;
  playbook: PlaybookType;
  seed: string;
  seed_type: 'url' | 'entity' | 'keyword';
  config: {
    max_depth: number;
    risk_threshold: number;
    max_hops_per_level: number;
    scrape_timeout_ms: number;
  };
  started_at: string;
  completed_at?: string;
  duration_ms?: number;

  // Investigation tree
  hops: Map<string, HuntHop>;
  root_hop_id: string;

  // Aggregated results
  total_hops: number;
  total_threats_found: number;
  highest_risk_score: number;
  unique_entities: Set<string>;
  visited_urls: Set<string>;

  // Report
  report?: HuntReport;
}

/** Generated investigation report */
export interface HuntReport {
  hunt_id: string;
  generated_at: string;
  classification: 'CLEAN' | 'SUSPICIOUS' | 'MALICIOUS' | 'CRITICAL';
  executive_summary: string;
  total_targets_investigated: number;
  threats_detected: number;
  highest_risk: number;
  evidence_chain: Array<{
    hop_id: string;
    target: string;
    risk_score: number;
    verdict: string;
    key_findings: string[];
  }>;
  entities_discovered: string[];
  shadow_matches: number;
  genomes_encoded: number;
  recommendations: string[];
}

// =============================================================
// PLAYBOOK DEFINITIONS
// =============================================================

const PLAYBOOKS: Record<PlaybookType, {
  description: string;
  default_depth: number;
  risk_threshold: number;
  max_per_level: number;
  priority_entities: string[];
}> = {
  OSINT_SWEEP: {
    description: 'Broad open-source intelligence sweep. Follows all high-risk leads.',
    default_depth: 3,
    risk_threshold: 0.3,
    max_per_level: 4,
    priority_entities: ['urls', 'ips', 'emails'],
  },
  DISINFO_TRACE: {
    description: 'Traces disinformation campaigns. Focuses on narrative patterns and source tracing.',
    default_depth: 3,
    risk_threshold: 0.25,
    max_per_level: 3,
    priority_entities: ['urls', 'emails'],
  },
  THREAT_ACTOR_PROFILE: {
    description: 'Deep-dive into a specific threat actor. Follows entity connections aggressively.',
    default_depth: 2,
    risk_threshold: 0.2,
    max_per_level: 5,
    priority_entities: ['urls', 'ips', 'emails', 'cves'],
  },
};

// =============================================================
// NEMESIS SERVICE
// =============================================================

@Injectable()
export class NemesisService {
  private readonly logger = new Logger('⚔️ Nemesis');
  private hunts: Map<string, Hunt> = new Map();

  constructor(
    private readonly threatService: ThreatService,
    private readonly scanService: ScanService,
    private readonly genomeService: GenomeService,
    private readonly shadowIdService: ShadowIdService,
    private readonly entityService: EntityService,
    private readonly nexusGateway: NexusGateway,
  ) { }

  // =============================================================
  // PUBLIC API
  // =============================================================

  /**
   * Start a new autonomous hunt
   */
  async startHunt(
    seed: string,
    playbook: PlaybookType = 'OSINT_SWEEP',
    config?: Partial<Hunt['config']>,
  ): Promise<{ huntId: string; status: string }> {
    const playbookDef = PLAYBOOKS[playbook] || PLAYBOOKS.OSINT_SWEEP;

    const huntId = `HUNT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const seedType = this.detectSeedType(seed);

    const hunt: Hunt = {
      id: huntId,
      status: 'ACTIVE',
      playbook,
      seed,
      seed_type: seedType,
      config: {
        max_depth: config?.max_depth ?? playbookDef.default_depth,
        risk_threshold: config?.risk_threshold ?? playbookDef.risk_threshold,
        max_hops_per_level: config?.max_hops_per_level ?? playbookDef.max_per_level,
        scrape_timeout_ms: config?.scrape_timeout_ms ?? 5000,
      },
      started_at: new Date().toISOString(),
      hops: new Map(),
      root_hop_id: '',
      total_hops: 0,
      total_threats_found: 0,
      highest_risk_score: 0,
      unique_entities: new Set(),
      visited_urls: new Set(),
    };

    this.hunts.set(huntId, hunt);

    this.logger.log(`[${huntId}] Hunt initiated | Seed: ${seed} | Playbook: ${playbook}`);

    // Broadcast hunt start
    this.nexusGateway.broadcastNemesisEvent('nemesis:hunt:start', {
      huntId,
      seed,
      playbook,
      playbookDescription: playbookDef.description,
      config: hunt.config,
    });

    // Execute hunt asynchronously (don't await — it runs in background)
    this.executeHunt(hunt).catch(err => {
      this.logger.error(`[${huntId}] Hunt failed: ${err.message}`);
      hunt.status = 'ERROR';
    });

    return { huntId, status: 'ACTIVE' };
  }

  /**
   * Get all hunts (serializable)
   */
  getHunts(): any[] {
    return Array.from(this.hunts.values()).map(h => this.serializeHunt(h));
  }

  /**
   * Get a specific hunt by ID
   */
  getHunt(huntId: string): any | null {
    const hunt = this.hunts.get(huntId);
    if (!hunt) return null;
    return this.serializeHunt(hunt);
  }

  /**
   * Abort an active hunt
   */
  abortHunt(huntId: string): { success: boolean; message: string } {
    const hunt = this.hunts.get(huntId);
    if (!hunt) return { success: false, message: 'Hunt not found' };
    if (hunt.status !== 'ACTIVE') return { success: false, message: `Hunt is already ${hunt.status}` };

    hunt.status = 'ABORTED';
    hunt.completed_at = new Date().toISOString();
    hunt.duration_ms = new Date(hunt.completed_at).getTime() - new Date(hunt.started_at).getTime();

    this.nexusGateway.broadcastNemesisEvent('nemesis:hunt:complete', {
      huntId,
      status: 'ABORTED',
      reason: 'User aborted',
    });

    this.logger.warn(`[${huntId}] Hunt ABORTED by user`);
    return { success: true, message: 'Hunt aborted' };
  }

  // =============================================================
  // HUNT EXECUTION ENGINE
  // =============================================================

  private async executeHunt(hunt: Hunt): Promise<void> {
    try {
      // Create root hop
      const rootHop = this.createHop(hunt, hunt.seed, hunt.seed_type, 0);
      hunt.root_hop_id = rootHop.id;

      // Execute the recursive investigation
      await this.executeHop(hunt, rootHop);

      // Only finalize if not aborted
      if (hunt.status === 'ACTIVE') {
        hunt.status = 'COMPLETED';
        hunt.completed_at = new Date().toISOString();
        hunt.duration_ms = new Date(hunt.completed_at).getTime() - new Date(hunt.started_at).getTime();

        // Generate report
        hunt.report = this.generateReport(hunt);

        this.logger.log(
          `[${hunt.id}] Hunt COMPLETED | ${hunt.total_hops} hops | ${hunt.total_threats_found} threats | ${hunt.duration_ms}ms`,
        );

        this.nexusGateway.broadcastNemesisEvent('nemesis:hunt:complete', {
          huntId: hunt.id,
          status: 'COMPLETED',
          report: hunt.report,
          duration_ms: hunt.duration_ms,
        });
      }
    } catch (error) {
      hunt.status = 'ERROR';
      hunt.completed_at = new Date().toISOString();
      this.logger.error(`[${hunt.id}] Hunt ERROR: ${error.message}`);

      this.nexusGateway.broadcastNemesisEvent('nemesis:hunt:complete', {
        huntId: hunt.id,
        status: 'ERROR',
        error: error.message,
      });
    }
  }

  /**
   * Execute a single investigation hop (recursive)
   */
  private async executeHop(hunt: Hunt, hop: HuntHop): Promise<void> {
    // Abort check
    if (hunt.status !== 'ACTIVE') return;

    hop.status = 'scraping';
    hop.timestamp_start = new Date().toISOString();
    hunt.total_hops++;

    this.logger.log(`[${hunt.id}] Hop ${hop.id} | Depth ${hop.depth} | Target: ${hop.target}`);

    // Broadcast hop start
    this.nexusGateway.broadcastNemesisEvent('nemesis:hop:start', {
      huntId: hunt.id,
      hopId: hop.id,
      depth: hop.depth,
      target: hop.target,
      target_type: hop.target_type,
    });

    try {
      // ─── STEP 1: SCRAPE ──────────────────────────────────────
      let textContent = '';

      if (hop.target_type === 'url') {
        // Avoid revisiting the same URL
        if (hunt.visited_urls.has(hop.target)) {
          hop.status = 'skipped';
          hop.skip_reason = 'Already visited';
          hop.timestamp_end = new Date().toISOString();
          return;
        }
        hunt.visited_urls.add(hop.target);

        const scraped = await this.scrapeUrl(hop.target, hunt.config.scrape_timeout_ms);
        hop.scraped_title = scraped.title;
        textContent = scraped.text;
        hop.scraped_text = textContent.substring(0, 500); // Store preview
        hop.scraped_text_length = textContent.length;
      } else {
        // For keyword/entity seeds, use the seed text directly
        textContent = hop.target;
        hop.scraped_text = textContent;
        hop.scraped_text_length = textContent.length;
      }

      if (!textContent || textContent.length < 20) {
        hop.status = 'skipped';
        hop.skip_reason = 'Insufficient content scraped';
        hop.timestamp_end = new Date().toISOString();
        return;
      }

      // ─── STEP 2: ML THREAT ANALYSIS ──────────────────────────
      hop.status = 'analyzing';

      const analysisText = textContent.substring(0, 2000); // Cap for model input
      const analysis = await this.threatService.analyze(analysisText);

      hop.threat_score = analysis.details?.threat_score ?? analysis.risk_score;
      hop.fact_score = analysis.details?.fact_score ?? 0;
      hop.ai_score = analysis.details?.ai_score ?? 0;
      hop.verdict = analysis.verdict;
      hop.category = analysis.category;
      hop.emotions = analysis.emotions;

      // Track highest risk
      if (analysis.risk_score > hunt.highest_risk_score) {
        hunt.highest_risk_score = analysis.risk_score;
      }

      // Count threats
      if (analysis.threat_detected) {
        hunt.total_threats_found++;

        // Alert on high-risk findings
        if (analysis.risk_score > 0.7) {
          this.nexusGateway.broadcastNemesisEvent('nemesis:hunt:alert', {
            huntId: hunt.id,
            hopId: hop.id,
            risk_score: analysis.risk_score,
            verdict: analysis.verdict,
            target: hop.target,
            message: `🚨 HIGH RISK detected at depth ${hop.depth}: ${analysis.verdict}`,
          });
        }
      }

      // ─── STEP 3: ENTITY EXTRACTION ───────────────────────────
      const entities = this.entityService.extractDetailed(analysisText);

      hop.entities = {
        all: entities.all?.slice(0, 20) || [],
        ips: entities.ips || [],
        urls: entities.urls || [],
        emails: entities.emails || [],
        cves: entities.cves || [],
        relationships: entities.relationships?.slice(0, 10) || [],
      };

      // Add to hunt's unique entity collection
      (hop.entities.all || []).forEach(e => hunt.unique_entities.add(e));

      // ─── STEP 4: SHADOW ID CHECK ────────────────────────────
      const shadowResult = this.shadowIdService.checkRecidivism(analysisText);
      hop.shadow_id = {
        match: shadowResult.match,
        type: shadowResult.type,
        signature_id: shadowResult.signature?.id,
        similarity: shadowResult.similarity,
      };

      // If this is a new threat, register it
      if (!shadowResult.match && analysis.risk_score > 0.5) {
        const newSig = this.shadowIdService.registerThreat(
          analysisText.substring(0, 500),
          `nemesis:${hunt.id}`,
          [hunt.playbook, hop.target_type],
        );
        hop.shadow_id.signature_id = newSig.id;
      }

      // ─── STEP 5: GENOME ENCODING ────────────────────────────
      try {
        const genome = this.genomeService.encodeGenome({
          text: analysisText,
          channel: `nemesis:${hunt.id}`,
          risk_score: analysis.risk_score,
          verdict: analysis.verdict,
          category: analysis.category,
          entities: entities,
          emotions: analysis.emotions,
        });
        hop.genome_id = genome.id;
        hop.dna_string = genome.dna_string;
      } catch (e) {
        // Genome encoding is non-critical
        this.logger.warn(`[${hunt.id}] Genome encoding failed for hop ${hop.id}: ${e.message}`);
      }

      // ─── STEP 6: PERSIST TO DB ──────────────────────────────
      try {
        await this.scanService.saveScan(`nemesis:${hunt.id}`, analysisText.substring(0, 1000), {
          risk_score: analysis.risk_score,
          verdict: analysis.verdict,
          category: analysis.category,
          emotions: analysis.emotions || {},
          entities: hop.entities.all,
          topics: [`nemesis_hunt`, hop.target_type],
          model: 'Nemesis-Hunter-v1',
        });
      } catch (e) {
        this.logger.warn(`[${hunt.id}] DB persist failed for hop ${hop.id}: ${e.message}`);
      }

      // Mark hop complete
      hop.status = 'complete';
      hop.timestamp_end = new Date().toISOString();

      // Broadcast analysis results
      this.nexusGateway.broadcastNemesisEvent('nemesis:hop:analyzed', {
        huntId: hunt.id,
        hopId: hop.id,
        depth: hop.depth,
        target: hop.target,
        threat_score: hop.threat_score,
        verdict: hop.verdict,
        entities_found: hop.entities.all.length,
        urls_found: hop.entities.urls.length,
        shadow_match: hop.shadow_id.match,
        genome_id: hop.genome_id,
      });

      // ─── STEP 7: DECIDE NEXT HOPS ───────────────────────────
      if (hop.depth < hunt.config.max_depth && hunt.status === 'ACTIVE') {
        const leads = this.extractLeads(hunt, hop);
        hop.leads_found = leads.length;
        hop.leads_followed = Math.min(leads.length, hunt.config.max_hops_per_level);

        // Follow the top N leads
        const leadsToFollow = leads.slice(0, hunt.config.max_hops_per_level);

        this.nexusGateway.broadcastNemesisEvent('nemesis:hop:complete', {
          huntId: hunt.id,
          hopId: hop.id,
          leads_found: hop.leads_found,
          leads_following: hop.leads_followed,
          next_targets: leadsToFollow.map(l => l.target),
        });

        // Execute child hops sequentially to be respectful to target servers
        for (const lead of leadsToFollow) {
          if (hunt.status !== 'ACTIVE') break;

          const childHop = this.createHop(hunt, lead.target, lead.type, hop.depth + 1);
          hop.child_hops.push(childHop.id);

          // Small delay between hops to avoid hammering servers
          await this.delay(800);
          await this.executeHop(hunt, childHop);
        }
      } else {
        hop.leads_found = 0;
        hop.leads_followed = 0;

        this.nexusGateway.broadcastNemesisEvent('nemesis:hop:complete', {
          huntId: hunt.id,
          hopId: hop.id,
          leads_found: 0,
          leads_following: 0,
          reason: hop.depth >= hunt.config.max_depth ? 'Max depth reached' : 'Hunt no longer active',
        });
      }
    } catch (error) {
      hop.status = 'error';
      hop.error = error.message;
      hop.timestamp_end = new Date().toISOString();

      this.logger.error(`[${hunt.id}] Hop ${hop.id} ERROR: ${error.message}`);
    }
  }

  // =============================================================
  // SCRAPING
  // =============================================================

  private async scrapeUrl(url: string, timeoutMs: number): Promise<{ title: string; text: string }> {
    try {
      const { data } = await axios.get(url, {
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        maxRedirects: 3,
      });

      const $ = cheerio.load(data);

      // Remove noise
      $('script, style, nav, footer, header, aside, iframe, noscript').remove();

      const title = $('title').text().trim() ||
        $('h1').first().text().trim() ||
        'Untitled';

      // Extract main content — try article, main, then fallback to body
      let text = '';
      const selectors = ['article', 'main', '.content', '.post-body', '.entry-content', 'body'];
      for (const sel of selectors) {
        const found = $(sel).text().trim();
        if (found && found.length > 100) {
          text = found;
          break;
        }
      }

      // Clean whitespace
      text = text.replace(/\s+/g, ' ').trim();

      return { title, text };
    } catch (error) {
      this.logger.warn(`Scrape failed for ${url}: ${error.message}`);
      return { title: 'Scrape Failed', text: '' };
    }
  }

  // =============================================================
  // LEAD EXTRACTION & PRIORITIZATION
  // =============================================================

  private extractLeads(hunt: Hunt, hop: HuntHop): Array<{ target: string; type: 'url' | 'entity'; score: number }> {
    const leads: Array<{ target: string; type: 'url' | 'entity'; score: number }> = [];
    const playbookDef = PLAYBOOKS[hunt.playbook];

    // Only follow leads from hops that show risk
    if ((hop.threat_score || 0) < hunt.config.risk_threshold) {
      return [];
    }

    // Extract URL leads
    if (playbookDef.priority_entities.includes('urls') && hop.entities?.urls) {
      for (const url of hop.entities.urls) {
        // Skip already visited or same-domain self-links
        if (hunt.visited_urls.has(url)) continue;
        if (!url.startsWith('http')) continue;

        leads.push({
          target: url,
          type: 'url',
          score: (hop.threat_score || 0) * 0.8, // Inherited risk with decay
        });
      }
    }

    // Sort by score descending
    leads.sort((a, b) => b.score - a.score);

    return leads;
  }

  // =============================================================
  // REPORT GENERATION
  // =============================================================

  private generateReport(hunt: Hunt): HuntReport {
    const hops = Array.from(hunt.hops.values()).filter(h => h.status === 'complete');

    // Build evidence chain from completed hops  
    const evidenceChain = hops
      .sort((a, b) => a.depth - b.depth)
      .map(hop => ({
        hop_id: hop.id,
        target: hop.target,
        risk_score: hop.threat_score || 0,
        verdict: hop.verdict || 'Unknown',
        key_findings: this.extractKeyFindings(hop),
      }));

    // Determine classification
    let classification: HuntReport['classification'] = 'CLEAN';
    if (hunt.highest_risk_score > 0.85) classification = 'CRITICAL';
    else if (hunt.highest_risk_score > 0.6) classification = 'MALICIOUS';
    else if (hunt.highest_risk_score > 0.3) classification = 'SUSPICIOUS';

    // Count shadow matches
    const shadowMatches = hops.filter(h => h.shadow_id?.match).length;
    const genomesEncoded = hops.filter(h => h.genome_id).length;

    // Generate executive summary
    const summary = this.buildExecutiveSummary(hunt, hops, classification, shadowMatches);

    // Generate recommendations
    const recommendations = this.buildRecommendations(hunt, hops, classification);

    return {
      hunt_id: hunt.id,
      generated_at: new Date().toISOString(),
      classification,
      executive_summary: summary,
      total_targets_investigated: hops.length,
      threats_detected: hunt.total_threats_found,
      highest_risk: hunt.highest_risk_score,
      evidence_chain: evidenceChain,
      entities_discovered: Array.from(hunt.unique_entities).slice(0, 50),
      shadow_matches: shadowMatches,
      genomes_encoded: genomesEncoded,
      recommendations,
    };
  }

  private extractKeyFindings(hop: HuntHop): string[] {
    const findings: string[] = [];

    if (hop.threat_score && hop.threat_score > 0.5) {
      findings.push(`Threat score: ${(hop.threat_score * 100).toFixed(0)}%`);
    }
    if (hop.ai_score && hop.ai_score > 0.5) {
      findings.push(`AI-generated content: ${(hop.ai_score * 100).toFixed(0)}% confidence`);
    }
    if (hop.shadow_id?.match) {
      findings.push(`Known threat match (${hop.shadow_id.type}, sig: ${hop.shadow_id.signature_id})`);
    }
    if (hop.entities?.cves && hop.entities.cves.length > 0) {
      findings.push(`CVEs referenced: ${hop.entities.cves.join(', ')}`);
    }
    if (hop.entities?.ips && hop.entities.ips.length > 0) {
      findings.push(`IPs extracted: ${hop.entities.ips.join(', ')}`);
    }
    if (hop.genome_id) {
      findings.push(`Genome encoded: ${hop.genome_id}`);
    }
    if (findings.length === 0) {
      findings.push('No significant indicators');
    }

    return findings;
  }

  private buildExecutiveSummary(
    hunt: Hunt,
    hops: HuntHop[],
    classification: string,
    shadowMatches: number,
  ): string {
    const parts: string[] = [];

    parts.push(
      `Nemesis autonomous hunt "${hunt.id}" completed using the ${hunt.playbook} playbook.`,
    );
    parts.push(
      `Investigated ${hops.length} targets across ${Math.max(...hops.map(h => h.depth), 0) + 1} depth levels starting from seed "${hunt.seed}".`,
    );

    if (hunt.total_threats_found > 0) {
      parts.push(
        `Detected ${hunt.total_threats_found} threats. Highest risk score: ${(hunt.highest_risk_score * 100).toFixed(0)}%.`,
      );
    } else {
      parts.push('No significant threats detected.');
    }

    if (shadowMatches > 0) {
      parts.push(`${shadowMatches} targets matched known threat signatures in Shadow ID database.`);
    }

    parts.push(`Overall classification: ${classification}.`);

    return parts.join(' ');
  }

  private buildRecommendations(hunt: Hunt, hops: HuntHop[], classification: string): string[] {
    const recs: string[] = [];

    if (classification === 'CRITICAL') {
      recs.push('IMMEDIATE ACTION: Escalate to security team. Critical threat indicators found.');
      recs.push('Block identified malicious IPs and URLs at the network perimeter.');
    } else if (classification === 'MALICIOUS') {
      recs.push('Investigate identified threat actors and entities further.');
      recs.push('Add discovered indicators to blocklists.');
    } else if (classification === 'SUSPICIOUS') {
      recs.push('Monitor identified entities for continued suspicious activity.');
      recs.push('Schedule a follow-up hunt in 24-48 hours.');
    } else {
      recs.push('No immediate action required. Continue routine monitoring.');
    }

    // CVE-specific recommendations
    const allCves = hops.flatMap(h => h.entities?.cves || []);
    if (allCves.length > 0) {
      recs.push(`Patch advisory: ${[...new Set(allCves)].join(', ')} referenced in threat intelligence.`);
    }

    // Recurring threat recommendations
    const shadowHits = hops.filter(h => h.shadow_id?.match);
    if (shadowHits.length > 2) {
      recs.push('Multiple recurring threat signatures detected. Consider proactive threat hunting on related infrastructure.');
    }

    return recs;
  }

  // =============================================================
  // HELPERS
  // =============================================================

  private createHop(hunt: Hunt, target: string, type: HuntHop['target_type'], depth: number): HuntHop {
    const hop: HuntHop = {
      id: `HOP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      depth,
      target,
      target_type: type,
      status: 'pending',
      timestamp_start: new Date().toISOString(),
      leads_found: 0,
      leads_followed: 0,
      child_hops: [],
    };

    hunt.hops.set(hop.id, hop);
    return hop;
  }

  private detectSeedType(seed: string): Hunt['seed_type'] {
    if (/^https?:\/\//i.test(seed)) return 'url';
    if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(seed)) return 'entity';
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(seed)) return 'entity';
    return 'keyword';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Serialize a Hunt to a plain object (Maps/Sets → arrays)
   */
  private serializeHunt(hunt: Hunt): any {
    return {
      id: hunt.id,
      status: hunt.status,
      playbook: hunt.playbook,
      seed: hunt.seed,
      seed_type: hunt.seed_type,
      config: hunt.config,
      started_at: hunt.started_at,
      completed_at: hunt.completed_at,
      duration_ms: hunt.duration_ms,
      total_hops: hunt.total_hops,
      total_threats_found: hunt.total_threats_found,
      highest_risk_score: hunt.highest_risk_score,
      unique_entities: Array.from(hunt.unique_entities),
      visited_urls: Array.from(hunt.visited_urls),
      hops: Array.from(hunt.hops.values()),
      root_hop_id: hunt.root_hop_id,
      report: hunt.report,
    };
  }
}
