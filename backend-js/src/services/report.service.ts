import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { ShadowIdService } from './shadow-id.service';
import { ChronosService } from './chronos.service';
import { NetworkAnalyticsService } from './network-analytics.service';

/**
 * SITREP Report Generator
 * ========================
 * Aggregates intelligence from ALL existing C.H.E.C.K. services
 * into a structured Situation Report (SITREP) — like a real SOC analyst.
 */

export interface SitrepReport {
  generated_at: string;
  time_range_hours: number;
  classification: 'ROUTINE' | 'ELEVATED' | 'CRITICAL';

  executive_summary: {
    total_messages: number;
    total_scans: number;
    critical_threats: number;
    high_risk: number;
    average_risk: number;
    active_channels: number;
    threat_trend: 'INCREASING' | 'DECREASING' | 'STABLE';
  };

  top_threats: Array<{
    id: string;
    channel: string;
    risk_score: number;
    verdict: string;
    category: string;
    message_preview: string;
    timestamp: string;
  }>;

  recurring_threats: Array<{
    id: string;
    hash: string;
    count: number;
    first_seen: string;
    last_seen: string;
    text_snippet: string;
    source_channels: string[];
    tags: string[];
  }>;

  narrative_threads: Array<{
    id: string;
    topic: string;
    velocity: number;
    risk_score: number;
    channels: string[];
    message_count: number;
    first_seen: string;
    last_seen: string;
  }>;

  network_hotspots: {
    total_nodes: number;
    total_links: number;
    communities: Array<{
      id: number;
      size: number;
      risk_level: string;
      density: number;
    }>;
    high_centrality_nodes: Array<{
      id: string;
      type: string;
      degree: number;
      pageRank: number;
    }>;
  };

  emotion_distribution: {
    dominant_emotion: string;
    breakdown: Record<string, number>;
    average_psych_vector: {
      fear: number;
      urgency: number;
      anger: number;
      manipulation: number;
    };
  };

  source_breakdown: Array<{
    source: string;
    count: number;
    percentage: number;
  }>;

  risk_forecast: {
    momentum: number;
    momentum_status: string;
    inflection_points: any[];
    temporal_pulse: any;
  };
}

@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly shadowId: ShadowIdService,
    private readonly chronos: ChronosService,
    private readonly networkAnalytics: NetworkAnalyticsService,
  ) {}

  /**
   * Generate a comprehensive Situation Report (SITREP)
   */
  async generateSitrep(hours: number = 24): Promise<SitrepReport> {
    this.logger.log(`[SITREP] Generating report for last ${hours}h...`);
    const startTime = Date.now();

    // Parallel data fetching from all services
    const [
      stats,
      recentScans,
      sourceBreakdown,
      timeline,
      alerts,
    ] = await Promise.all([
      this.supabase.getStats().catch(() => null),
      this.supabase.getRecentScans(200).catch(() => []),
      this.supabase.getSourceBreakdown().catch(() => []),
      this.supabase.getTimeline(hours).catch(() => []),
      this.supabase.getAlerts(50).catch(() => []),
    ]);

    // Fetch advanced features (may fail gracefully)
    const [
      narrativeThreads,
      entityNetwork,
      temporalPulse,
    ] = await Promise.all([
      this.chronos.getNarrativeThreads(hours).catch(() => []),
      this.supabase.getEntityNetwork({ limit: 100, includeMetrics: true }).catch(() => ({ nodes: [], links: [] })),
      this.chronos.getTemporalPulse().catch(() => null),
    ]);

    // 1. EXECUTIVE SUMMARY
    const executiveSummary = this.buildExecutiveSummary(stats, timeline);

    // 2. TOP THREATS (highest risk scans)
    const topThreats = this.extractTopThreats(recentScans);

    // 3. RECURRING THREATS from Shadow ID
    const recurringThreats = this.getRecurringThreats();

    // 4. NARRATIVE THREADS from Chronos
    const threads = (narrativeThreads || []).map((t: any) => ({
      id: t.id,
      topic: t.topic,
      velocity: t.velocity,
      risk_score: t.riskScore,
      channels: t.channels || [],
      message_count: t.messages?.length || 0,
      first_seen: t.firstSeen?.toISOString?.() || '',
      last_seen: t.lastSeen?.toISOString?.() || '',
    }));

    // 5. NETWORK HOTSPOTS
    const networkHotspots = this.buildNetworkHotspots(entityNetwork);

    // 6. EMOTION DISTRIBUTION
    const emotionDistribution = this.buildEmotionDistribution(recentScans);

    // 7. SOURCE BREAKDOWN
    const sources = this.buildSourceBreakdown(sourceBreakdown, recentScans);

    // 8. RISK FORECAST
    const riskForecast = await this.buildRiskForecast(temporalPulse);

    // Determine overall classification
    const classification = this.determineClassification(executiveSummary);

    const elapsed = Date.now() - startTime;
    this.logger.log(`[SITREP] Report generated in ${elapsed}ms | Classification: ${classification}`);

    return {
      generated_at: new Date().toISOString(),
      time_range_hours: hours,
      classification,
      executive_summary: executiveSummary,
      top_threats: topThreats,
      recurring_threats: recurringThreats,
      narrative_threads: threads,
      network_hotspots: networkHotspots,
      emotion_distribution: emotionDistribution,
      source_breakdown: sources,
      risk_forecast: riskForecast,
    };
  }

  // ===================== PRIVATE BUILDERS =====================

  private buildExecutiveSummary(stats: any, timeline: any[]) {
    const s = stats || {};

    // Determine threat trend from timeline
    let trend: 'INCREASING' | 'DECREASING' | 'STABLE' = 'STABLE';
    if (timeline && timeline.length >= 2) {
      const recent = timeline.slice(0, Math.ceil(timeline.length / 2));
      const older = timeline.slice(Math.ceil(timeline.length / 2));
      const recentAvg = recent.reduce((a: number, t: any) => a + (t.critical || 0), 0) / (recent.length || 1);
      const olderAvg = older.reduce((a: number, t: any) => a + (t.critical || 0), 0) / (older.length || 1);
      if (recentAvg > olderAvg * 1.2) trend = 'INCREASING';
      else if (recentAvg < olderAvg * 0.8) trend = 'DECREASING';
    }

    return {
      total_messages: s.total_messages || 0,
      total_scans: s.total_scans || 0,
      critical_threats: s.critical_threats || 0,
      high_risk: s.high_risk || 0,
      average_risk: Math.round((s.average_risk || 0) * 100) / 100,
      active_channels: s.active_channels || 0,
      threat_trend: trend,
    };
  }

  private extractTopThreats(scans: any[]): SitrepReport['top_threats'] {
    return (scans || [])
      .filter((s: any) => s.risk_score > 0.7)
      .sort((a: any, b: any) => b.risk_score - a.risk_score)
      .slice(0, 10)
      .map((s: any) => ({
        id: s.id,
        channel: s.channel || 'unknown',
        risk_score: Math.round(s.risk_score * 100) / 100,
        verdict: s.verdict || 'Unknown',
        category: s.category || 'Uncategorized',
        message_preview: (s.message || '').substring(0, 120) + '...',
        timestamp: s.created_at || s.timestamp || '',
      }));
  }

  private getRecurringThreats(): SitrepReport['recurring_threats'] {
    try {
      // Access Shadow ID's internal signature database
      const shadowDb = (this.shadowId as any).signatures as Map<string, any>;
      if (!shadowDb || shadowDb.size === 0) return [];

      return Array.from(shadowDb.values())
        .filter((s: any) => s.count > 1)
        .sort((a: any, b: any) => b.count - a.count)
        .slice(0, 10)
        .map((s: any) => ({
          id: s.id,
          hash: s.hash.substring(0, 16) + '...',
          count: s.count,
          first_seen: s.first_seen,
          last_seen: s.last_seen,
          text_snippet: s.text_snippet.substring(0, 80) + '...',
          source_channels: s.source_channels,
          tags: s.tags,
        }));
    } catch {
      return [];
    }
  }

  private buildNetworkHotspots(network: any): SitrepReport['network_hotspots'] {
    const nodes = network?.nodes || [];
    const links = network?.links || [];

    // Compute community detection if we have enough nodes
    let communities: any[] = [];
    let highCentrality: any[] = [];

    if (nodes.length > 2) {
      try {
        const communityMap = this.networkAnalytics.detectCommunities(nodes, links);
        const communityInfo = this.networkAnalytics.getCommunityInfo(nodes, links, communityMap);
        communities = communityInfo.slice(0, 5).map((c: any) => ({
          id: c.id,
          size: c.size,
          risk_level: c.riskLevel,
          density: Math.round(c.density * 100) / 100,
        }));

        // Get high centrality nodes
        const degreeMap = this.networkAnalytics.calculateDegreeCentrality(nodes, links);
        const pageRankMap = this.networkAnalytics.calculatePageRank(nodes, links);
        highCentrality = nodes
          .map((n: any) => ({
            id: n.id,
            type: n.type || 'unknown',
            degree: degreeMap.get(n.id) || 0,
            pageRank: Math.round((pageRankMap.get(n.id) || 0) * 1000) / 1000,
          }))
          .sort((a: any, b: any) => b.pageRank - a.pageRank)
          .slice(0, 5);
      } catch {
        // Analytics may fail on sparse graphs
      }
    }

    return {
      total_nodes: nodes.length,
      total_links: links.length,
      communities,
      high_centrality_nodes: highCentrality,
    };
  }

  private buildEmotionDistribution(scans: any[]): SitrepReport['emotion_distribution'] {
    const emotionCounts: Record<string, number> = {};
    const psychTotal = { fear: 0, urgency: 0, anger: 0, manipulation: 0 };
    let psychCount = 0;

    (scans || []).forEach((s: any) => {
      // Count emotions from scan data
      if (s.emotions) {
        const emotions = typeof s.emotions === 'string' ? JSON.parse(s.emotions) : s.emotions;
        if (emotions.dominant) {
          emotionCounts[emotions.dominant] = (emotionCounts[emotions.dominant] || 0) + 1;
        }
        if (emotions.scores) {
          Object.entries(emotions.scores).forEach(([emotion, score]: [string, any]) => {
            emotionCounts[emotion] = (emotionCounts[emotion] || 0) + (score > 0.3 ? 1 : 0);
          });
        }
      }

      // Aggregate psych vectors from ai_response
      if (s.ai_response?.psych_vector) {
        psychTotal.fear += s.ai_response.psych_vector.fear || 0;
        psychTotal.urgency += s.ai_response.psych_vector.urgency || 0;
        psychTotal.anger += s.ai_response.psych_vector.anger || 0;
        psychTotal.manipulation += s.ai_response.psych_vector.manipulation || 0;
        psychCount++;
      }
    });

    // Find dominant emotion
    let dominant = 'neutral';
    let maxCount = 0;
    Object.entries(emotionCounts).forEach(([emotion, count]) => {
      if (count > maxCount) { dominant = emotion; maxCount = count; }
    });

    return {
      dominant_emotion: dominant,
      breakdown: emotionCounts,
      average_psych_vector: {
        fear: psychCount > 0 ? Math.round(psychTotal.fear / psychCount) : 0,
        urgency: psychCount > 0 ? Math.round(psychTotal.urgency / psychCount) : 0,
        anger: psychCount > 0 ? Math.round(psychTotal.anger / psychCount) : 0,
        manipulation: psychCount > 0 ? Math.round(psychTotal.manipulation / psychCount) : 0,
      },
    };
  }

  private buildSourceBreakdown(sourceData: any[], scans: any[]): SitrepReport['source_breakdown'] {
    // Try official source breakdown first
    if (sourceData && sourceData.length > 0) {
      const total = sourceData.reduce((a: number, s: any) => a + (s.count || 0), 0);
      return sourceData.map((s: any) => ({
        source: s.source_type || s.source || 'unknown',
        count: s.count || 0,
        percentage: total > 0 ? Math.round(((s.count || 0) / total) * 100) : 0,
      }));
    }

    // Fallback: derive from scan channel names
    const channelCounts: Record<string, number> = {};
    (scans || []).forEach((s: any) => {
      const ch = s.channel || 'unknown';
      channelCounts[ch] = (channelCounts[ch] || 0) + 1;
    });

    const total = Object.values(channelCounts).reduce((a, b) => a + b, 0);
    return Object.entries(channelCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([source, count]) => ({
        source,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      }));
  }

  private async buildRiskForecast(temporalPulse: any): Promise<SitrepReport['risk_forecast']> {
    let momentum: any = { score: 0, status: 'calm' };
    let inflectionPoints: any[] = [];

    try {
      momentum = await this.chronos.getNarrativeMomentum().catch(() => ({ score: 0, status: 'calm' }));
      // Attempt to get inflection points from any active thread
      const threads = await this.chronos.getNarrativeThreads(24).catch(() => []);
      if (threads.length > 0) {
        inflectionPoints = await this.chronos.detectInflectionPoints(threads[0].id).catch(() => []);
      }
    } catch {
      // Chronos may not have enough data
    }

    return {
      momentum: momentum?.score || 0,
      momentum_status: momentum?.status || 'calm',
      inflection_points: inflectionPoints.slice(0, 5),
      temporal_pulse: temporalPulse || null,
    };
  }

  private determineClassification(summary: SitrepReport['executive_summary']): SitrepReport['classification'] {
    if (summary.critical_threats > 5 || summary.threat_trend === 'INCREASING') return 'CRITICAL';
    if (summary.critical_threats > 0 || summary.high_risk > 5) return 'ELEVATED';
    return 'ROUTINE';
  }
}
