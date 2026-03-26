import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { ProsecutorService } from './detectors/prosecutor.service';
import { JudgeService } from './detectors/judge.service';
import { ConfigService } from './config.service';

@Injectable()
export class ScanService {
  constructor(
    private supabase: SupabaseService,
    private prosecutorService: ProsecutorService,
    private judgeService: JudgeService,
    private configService: ConfigService,
  ) { }

  async saveScan(channel: string, content: string, analysis: any, sourceType: string = 'unknown') {
    const config = this.configService.getConfig();

    // Save message first
    const savedMsg = await this.supabase.saveMessage(channel, content, sourceType);

    // Apply Sensitivity to Threat Thresholds
    const modifier = 0.8 - (config.sensitivity || 0.8);

    let verdict = 'Safe';
    if (analysis.risk_score > 0.7 + modifier) verdict = 'CRITICAL THREAT';
    else if (analysis.risk_score > 0.5 + modifier) verdict = 'High Risk';
    else if (analysis.risk_score > 0.3 + modifier) verdict = 'Moderate Risk';
    else if (analysis.risk_score > 0.15 + modifier) verdict = 'Low Risk';

    // Prosecutor Agent Analysis
    let legalAnalysis = null;
    if (config.active_agents?.prosecutor) {
      legalAnalysis = this.prosecutorService.analyze(content);
    }

    // Prepare analysis object
    const fullAnalysis = {
      ...analysis,
      verdict,
      category: analysis.category,
      emotions: analysis.emotions,
      entities: analysis.entities,
      topics: analysis.topics,
      legal: legalAnalysis,
      model: analysis.model || 'NEXUS-9',
    };

    // Save scan to Supabase
    const savedScan = await this.supabase.saveScan(savedMsg.id, fullAnalysis);

    // console.log(`📊 Saved: ${channel} | Risk: ${analysis.risk_score} | ${verdict}`);

    return {
      ...savedScan,
      legal: legalAnalysis,
    };
  }

  async getRecentScans() {
    return this.supabase.getRecentScans(50);
  }

  async getTopology() {
    // 1. Get all active channels (Nodes)
    const channels = await this.supabase.getChannels();

    // 2. Get recent critical threats (Edges/Vectors)
    const threats = await this.supabase.getRecentScans(100);
    const criticalThreats = threats.filter(t => t.risk_score > 0.7);

    // 3. Construct Graph Data
    const nodes = [
      { id: 'CORE', group: 1, val: 50, name: 'NEXUS CORE' }, // Central Node
      ...channels.map(c => ({
        id: c.name,
        group: 2,
        val: 20,
        name: c.name
      }))
    ];

    const links = channels.map(c => ({
      source: 'CORE',
      target: c.name,
      color: '#38bdf8' // Blue (Safe connection)
    }));

    // Add Threat Vectors (Red links from external/unknown to channels)
    criticalThreats.forEach((t, i) => {
      const threatNodeId = `THREAT_${i}`;
      nodes.push({ id: threatNodeId, group: 3, val: 10, name: t.category || 'Unknown Threat' });
      links.push({
        source: threatNodeId,
        target: t.channel || 'CORE',
        color: '#f87171' // Red (Attack)
      });
    });

    return { nodes, links };
  }

  async getThreatPrediction() {
    // Simply fetch timeline and apply simple linear projection for now
    const timeline = await this.supabase.getTimeline(24);
    if (timeline.length < 2) return [];

    const lastPoint = timeline[timeline.length - 1];
    const predicted = [];

    // Simple projection logic (mocked for stability based on real last value)
    let currentTotal = lastPoint.total;

    for (let i = 1; i <= 6; i++) {
      // Fluctuate by +/- 20%
      const fluctuation = 1 + (Math.random() * 0.4 - 0.2);
      currentTotal = Math.max(0, Math.round(currentTotal * fluctuation));

      // Confidence interval widens
      const uncertainty = i * 8;

      predicted.push({
        time: `+${i * 10}m`,
        val: currentTotal,
        min: Math.max(0, currentTotal - uncertainty),
        max: currentTotal + uncertainty
      });
    }

    return predicted;
  }

  async getStats() {
    return this.supabase.getStats();
  }

  async getTimeline(hours: number = 24) {
    return this.supabase.getTimeline(hours);
  }

  async getAlerts(limit: number = 10) {
    return this.supabase.getAlerts(limit);
  }

  async getFilteredRecent(filters: { risk?: string; channel?: string; hours?: number; limit?: number }) {
    // For now, use the basic recent scans - filtering can be enhanced later
    return this.supabase.getRecentScans(filters.limit || 50);
  }

  // ==================== ADMIN UTILITIES ====================

  async purgeAll() {
    return this.supabase.purgeAll();
  }

  async backupDb() {
    // Supabase handles backups automatically
    return {
      status: 'info',
      message: 'Supabase automatically backs up your data. Access backups in your Supabase dashboard.'
    };
  }

  async submitFeedback(id: string, correct: boolean, correction: string) {
    return this.supabase.submitFeedback(id, correct, correction);
  }
}
