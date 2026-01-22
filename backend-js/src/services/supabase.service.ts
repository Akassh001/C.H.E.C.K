import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Injectable, OnModuleInit } from '@nestjs/common';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private supabase: SupabaseClient;

  onModuleInit() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY in environment variables');
    }

    this.supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: false,
      },
    });

    console.log('🚀 Supabase client initialized');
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
      console.error('Error saving message:', error);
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
      console.error('Error saving scan:', error);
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
      console.error('Error fetching recent scans:', error);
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
          ai: details.ai_score || 0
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
      console.error('Error fetching stats:', error);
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

  async getEntityNetwork() {
    // 1. Get recent high-risk scans with entities
    const { data: scans, error } = await this.supabase
      .from('scans')
      .select('id, risk_score, entities, verdict, messages(channel, source_type)')
      .gt('risk_score', 0.5) // Only relevant threats
      .limit(50); // Performance limit

    if (error || !scans) return { nodes: [], links: [] };

    const nodes = new Map<string, any>();
    const links: any[] = [];

    // Helper to add node
    const addNode = (id: string, type: string, riskStr: string, val: number) => {
      if (!nodes.has(id)) {
        // Determine group/color based on type/risk
        let group = 1;
        if (type === 'THREAT') group = 3;
        else if (type === 'CHANNEL') group = 2;

        nodes.set(id, { id, group, val, type, risk: riskStr });
      } else {
        // Update value (centrality)
        const node = nodes.get(id);
        node.val += 2;
      }
    };

    scans.forEach(scan => {
      const msg = scan.messages as any;
      const channel = msg?.channel || 'UNKNOWN_CHANNEL';
      const entities = scan.entities as any; // JSONB

      // Channel Node
      addNode(channel, 'CHANNEL', 'low', 20);

      // Extract Entities
      const allEntities = [];

      // Access 'all' array from EntityExtractor output structure
      if (entities && Array.isArray(entities.all)) {
        entities.all.forEach((entity: string) => {
          allEntities.push(entity);
        });
      }
      // Fallback for older format or direct lists
      else if (Array.isArray(entities)) {
        entities.forEach(e => allEntities.push(e));
      }

      // Create Nodes for Entities & Links to Channel
      allEntities.forEach((entity: string) => {
        // Skip common false positives if needed
        if (entity.length < 3) return;

        addNode(entity, 'THREAT', scan.verdict, 10);

        // Link Entity <-> Channel
        links.push({
          source: entity,
          target: channel,
          color: scan.risk_score > 0.8 ? '#ef4444' : '#fbbf24' // Red or Amber
        });
      });

      // Link Entities to each other (co-occurrence)
      for (let i = 0; i < allEntities.length; i++) {
        for (let j = i + 1; j < allEntities.length; j++) {
          links.push({
            source: allEntities[i],
            target: allEntities[j],
            color: '#ffffff30' // Faint connection
          });
        }
      }
    });

    return {
      nodes: Array.from(nodes.values()),
      links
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
    console.warn('⚠️ PURGING ALL DATA');
    await this.supabase.from('alerts').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await this.supabase.from('feedback').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await this.supabase.from('scans').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await this.supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    return { success: true, message: 'Database purged' };
  }
}
