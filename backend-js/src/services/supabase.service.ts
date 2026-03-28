import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private supabase: SupabaseClient;

  onModuleInit() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      this.logger.warn('⚠️ Missing SUPABASE_URL or SUPABASE_ANON_KEY — database features disabled');
      return;
    }

    this.supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: false,
      },
    });

    this.logger.log('Supabase client initialized');
  }

  get client(): SupabaseClient {
    return this.supabase;
  }

  // ==================== MESSAGE OPERATIONS ====================

  async saveMessage(channel: string, message: string, sourceType: string = 'telegram') {
    // Try to find existing message first (upsert behavior)
    const { data: existing } = await this.supabase
      .from('messages')
      .select('id')
      .eq('channel', channel)
      .eq('message', message)
      .single();

    if (existing) {
      return existing;
    }

    const { data, error } = await this.supabase
      .from('messages')
      .insert({
        channel,
        message,
        source_type: sourceType,
        timestamp: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Error saving message:', error.message);
      throw error;
    }

    return data;
  }

  // ==================== SCAN OPERATIONS ====================

  async saveScan(messageId: string, analysis: any) {
    const { data, error } = await this.supabase
      .from('scans')
      .insert({
        message_id: messageId,
        risk_score: analysis.risk_score || 0,
        verdict: analysis.verdict || 'Safe',
        category: analysis.category,
        emotions: analysis.emotions || {},
        entities: analysis.entities || {},
        topics: analysis.topics || [],
        legal_analysis: analysis.legal || {},
        ai_response: analysis,
        model_used: analysis.model || 'NEXUS-9',
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Error saving scan:', error.message);
      throw error;
    }

    // Create alert if high risk
    if (analysis.risk_score > 0.7) {
      await this.createAlert(data.id, analysis.verdict,
        analysis.risk_score > 0.85 ? 'critical' : 'high'
      );
    }

    return data;
  }

  async getRecentScans(limit: number = 50) {
    const { data, error } = await this.supabase
      .from('scans')
      .select(`
        id,
        risk_score,
        verdict,
        category,
        ai_response,
        emotions,
        created_at,
        messages (
          id,
          channel,
          message,
          timestamp
        )
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      this.logger.warn('Error fetching recent scans:', error.message);
      return [];
    }

    return data.map((scan: any) => {
      const msg = scan.messages as { id: string; channel: string; message: string; timestamp: string } | null;
      // Extract scores from ai_response
      const details = scan.ai_response?.details || {};

      return {
        id: scan.id,
        risk_score: scan.risk_score,
        verdict: scan.verdict,
        category: scan.category,
        text: msg?.message,
        message: msg?.message,
        channel: msg?.channel,
        timestamp: msg?.timestamp || scan.created_at,
        scores: {
          threat: details.threat_score || 0,
          fact: details.fact_score || 0,
          ai: details.ai_score || 0,
          llm: details.llm_score || 0,
          misinfo: details.misinfo_score || 0
        },
        emotions: scan.emotions
      };
    });
  }

  // ==================== STATS & ANALYTICS ====================

  async getStats() {
    const { data, error } = await this.supabase
      .from('dashboard_stats')
      .select('*')
      .single();

    if (error) {
      this.logger.warn('Error fetching stats, calculating manually:', error.message);
      // Fallback: calculate manually
      return this.calculateStatsManually();
    }

    return {
      total_messages: data.total_messages || 0,
      total_scans: data.total_scans || 0,
      critical_threats: data.critical_threats || 0,
      high_risk: data.high_risk || 0,
      moderate_risk: data.moderate_risk || 0,
      safe: data.safe || 0,
      average_risk: data.average_risk || 0,
      active_channels: data.active_channels || 0,
      coverage: data.total_messages > 0
        ? ((data.total_scans / data.total_messages) * 100).toFixed(1)
        : 0,
    };
  }

  private async calculateStatsManually() {
    const { count: totalMessages } = await this.supabase
      .from('messages')
      .select('*', { count: 'exact', head: true });

    const { count: totalScans } = await this.supabase
      .from('scans')
      .select('*', { count: 'exact', head: true });

    const { count: criticalThreats } = await this.supabase
      .from('scans')
      .select('*', { count: 'exact', head: true })
      .gt('risk_score', 0.7);

    const { data: avgData } = await this.supabase
      .from('scans')
      .select('risk_score');

    const avgRisk = avgData?.length
      ? avgData.reduce((sum, s) => sum + s.risk_score, 0) / avgData.length
      : 0;

    return {
      total_messages: totalMessages || 0,
      total_scans: totalScans || 0,
      critical_threats: criticalThreats || 0,
      average_risk: avgRisk,
      coverage: totalMessages ? ((totalScans / totalMessages) * 100).toFixed(1) : 0,
    };
  }

  async getTimeline(hours: number = 24) {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    const { data, error } = await this.supabase
      .from('scans')
      .select('created_at, risk_score')
      .gte('created_at', cutoff)
      .order('created_at', { ascending: true });

    if (error || !data) return [];

    // Group by hour
    const hourlyData: Record<string, { total: number; critical: number }> = {};

    data.forEach(scan => {
      const hour = new Date(scan.created_at).toISOString().slice(0, 13) + ':00:00Z';
      if (!hourlyData[hour]) {
        hourlyData[hour] = { total: 0, critical: 0 };
      }
      hourlyData[hour].total++;
      if (scan.risk_score > 0.7) {
        hourlyData[hour].critical++;
      }
    });

    return Object.entries(hourlyData).map(([hour, counts]) => ({
      hour,
      label: new Date(hour).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ...counts,
    }));
  }

  async getAlerts(limit: number = 10) {
    const { data, error } = await this.supabase
      .from('scans')
      .select(`
        id,
        risk_score,
        verdict,
        created_at,
        messages (
          message,
          channel
        )
      `)
      .gt('risk_score', 0.7)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) return [];

    return data.map((scan: any) => {
      const msg = scan.messages as { message: string; channel: string } | null;
      return {
        id: scan.id,
        risk_score: scan.risk_score,
        verdict: scan.verdict,
        message: msg?.message ? msg.message.substring(0, 100) + '...' : '',
        channel: msg?.channel,
        timestamp: scan.created_at,
      };
    });
  }

  // ==================== NEW ANALYTICS ====================

  async getSourceBreakdown() {
    // 1. Get all messages with their source_type
    const { data, error } = await this.supabase
      .from('messages')
      .select('source_type, id');

    if (error || !data) return [];

    // 2. Count by source type
    const breakdown: Record<string, number> = {};
    const total = data.length;

    data.forEach(msg => {
      const source = msg.source_type || 'unknown';
      breakdown[source] = (breakdown[source] || 0) + 1;
    });

    // 3. Format for chart
    return Object.entries(breakdown).map(([source, count]) => ({
      source: source.toUpperCase(),
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0
    }));
  }

  async getEntityNetwork(options?: { minRisk?: number; limit?: number; includeMetrics?: boolean }) {
    const minRisk = options?.minRisk || 0.5;
    const limit = options?.limit || 100;
    const includeMetrics = options?.includeMetrics !== false;

    // 1. Get recent high-risk scans with entities and timestamps
    const { data: scans, error } = await this.supabase
      .from('scans')
      .select('id, risk_score, entities, verdict, created_at, messages(channel, source_type, timestamp)')
      .gt('risk_score', minRisk)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !scans) return { nodes: [], links: [], stats: null, communities: [] };

    const nodes = new Map<string, any>();
    const linkMap = new Map<string, any>(); // Use map to track co-occurrence frequency
    const entityTimestamps = new Map<string, Date[]>();

    // Helper to add or update node
    const addNode = (id: string, type: string, riskStr: string, val: number, timestamp?: Date) => {
      if (!nodes.has(id)) {
        let group = 1;
        if (type === 'THREAT') group = 3;
        else if (type === 'CHANNEL') group = 2;

        nodes.set(id, {
          id,
          group,
          val,
          type,
          risk: riskStr,
          temporal: {
            firstSeen: timestamp || new Date(),
            lastSeen: timestamp || new Date(),
            frequency: 1
          }
        });

        if (timestamp) {
          entityTimestamps.set(id, [timestamp]);
        }
      } else {
        const node = nodes.get(id);
        node.val += 2;

        if (timestamp) {
          const timestamps = entityTimestamps.get(id) || [];
          timestamps.push(timestamp);
          entityTimestamps.set(id, timestamps);

          node.temporal.lastSeen = timestamp;
          node.temporal.frequency++;
        }
      }
    };

    // Helper to add or update link with weight
    const addLink = (source: string, target: string, riskScore: number) => {
      // Create consistent link key (alphabetically sorted to treat as undirected)
      const linkKey = [source, target].sort().join('|');

      if (!linkMap.has(linkKey)) {
        linkMap.set(linkKey, {
          source,
          target,
          weight: 1,
          riskScore,
          color: riskScore > 0.8 ? '#ef4444' : (riskScore > 0.6 ? '#fbbf24' : '#ffffff30')
        });
      } else {
        const link = linkMap.get(linkKey);
        link.weight++;
        link.riskScore = Math.max(link.riskScore, riskScore);
        // Update color based on highest risk
        link.color = link.riskScore > 0.8 ? '#ef4444' : (link.riskScore > 0.6 ? '#fbbf24' : '#ffffff50');
      }
    };

    // Process scans
    scans.forEach(scan => {
      const msg = scan.messages as any;
      const channel = msg?.channel || 'UNKNOWN_CHANNEL';
      const timestamp = new Date(scan.created_at);
      const entities = scan.entities as any;

      // Channel Node
      addNode(channel, 'CHANNEL', 'low', 20, timestamp);

      // Extract Entities
      const allEntities: string[] = [];

      if (entities && Array.isArray(entities.all)) {
        entities.all.forEach((entity: string) => {
          allEntities.push(entity);
        });
      } else if (Array.isArray(entities)) {
        entities.forEach(e => allEntities.push(e));
      }

      // Create Nodes for Entities & Links to Channel
      allEntities.forEach((entity: string) => {
        if (entity.length < 3) return;

        addNode(entity, 'THREAT', scan.verdict, 10, timestamp);
        addLink(entity, channel, scan.risk_score);
      });

      // Link Entities to each other (co-occurrence) with weights
      for (let i = 0; i < allEntities.length; i++) {
        for (let j = i + 1; j < allEntities.length; j++) {
          addLink(allEntities[i], allEntities[j], scan.risk_score * 0.8);
        }
      }
    });

    // Calculate temporal trends
    if (includeMetrics) {
      nodes.forEach((node, id) => {
        const timestamps = entityTimestamps.get(id) || [];
        if (timestamps.length > 1) {
          // Simple trend analysis: compare first half to second half
          const midpoint = Math.floor(timestamps.length / 2);
          const firstHalf = midpoint;
          const secondHalf = timestamps.length - midpoint;

          if (secondHalf > firstHalf * 1.2) {
            node.temporal.trend = 'increasing';
          } else if (firstHalf > secondHalf * 1.2) {
            node.temporal.trend = 'decreasing';
          } else {
            node.temporal.trend = 'stable';
          }
        } else {
          node.temporal.trend = 'stable';
        }
      });
    }

    const nodesArray = Array.from(nodes.values());
    const linksArray = Array.from(linkMap.values());

    // Calculate basic network stats
    const stats = includeMetrics ? {
      totalNodes: nodesArray.length,
      totalLinks: linksArray.length,
      threatNodes: nodesArray.filter(n => n.type === 'THREAT').length,
      channelNodes: nodesArray.filter(n => n.type === 'CHANNEL').length,
      averageDegree: (linksArray.length * 2 / nodesArray.length).toFixed(2),
      strongLinks: linksArray.filter(l => l.weight > 2).length,
    } : null;

    return {
      nodes: nodesArray,
      links: linksArray,
      stats,
      communities: [] // Will be populated by controller using NetworkAnalyticsService
    };
  }

  // ==================== ALERTS ====================

  async createAlert(scanId: string, message: string, severity: string = 'high') {
    await this.supabase
      .from('alerts')
      .insert({
        scan_id: scanId,
        message,
        severity,
      });
  }

  // ==================== CHANNELS ====================

  async getChannels() {
    const { data, error } = await this.supabase
      .from('channels')
      .select('*')
      .order('created_at', { ascending: false });

    return error ? [] : data;
  }

  async addChannel(name: string, type: string = 'telegram') {
    const { data, error } = await this.supabase
      .from('channels')
      .insert({ name, type })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteChannel(id: string) {
    const { error } = await this.supabase
      .from('channels')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }

  // ==================== CONFIG ====================

  async getConfig() {
    const { data, error } = await this.supabase
      .from('system_config')
      .select('key, value');

    if (error || !data) return {};

    const config: Record<string, any> = {};
    data.forEach(row => {
      try {
        config[row.key] = typeof row.value === 'string'
          ? JSON.parse(row.value)
          : row.value;
      } catch (e) {
        // If not valid JSON, return as plain string
        config[row.key] = row.value;
      }
    });

    return config;
  }

  async updateConfig(key: string, value: any) {
    const { error } = await this.supabase
      .from('system_config')
      .upsert({
        key,
        value: JSON.stringify(value),
        updated_at: new Date().toISOString(),
      });

    if (error) throw error;
    return { success: true };
  }

  // ==================== FEEDBACK ====================

  async submitFeedback(scanId: string, correct: boolean, correction: string) {
    const { error } = await this.supabase
      .from('feedback')
      .insert({
        scan_id: scanId,
        is_correct: correct,
        correct_verdict: correction,
      });

    if (error) throw error;
    return { success: true, message: 'Feedback recorded' };
  }

  // ==================== ADMIN ====================

  async purgeAll() {
    this.logger.warn('⚠️ PURGING ALL DATA');
    await this.supabase.from('alerts').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await this.supabase.from('feedback').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await this.supabase.from('scans').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await this.supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    return { success: true, message: 'Database purged' };
  }
}
