import { Pool } from 'pg';
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';

/**
 * Local PostgreSQL data layer — replaces the former Supabase-backed
 * SupabaseService. Same public method surface (saveMessage, saveScan,
 * getRecentScans, getStats, ...) so every consumer only needed its
 * import/type swapped, not its call sites.
 */
@Injectable()
export class PostgresService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PostgresService.name);
  private pool: Pool;

  async onModuleInit() {
    this.pool = new Pool({
      host: process.env.PGHOST || 'localhost',
      port: process.env.PGPORT ? parseInt(process.env.PGPORT) : 5432,
      database: process.env.PGDATABASE || 'check_db',
      user: process.env.PGUSER || undefined,
      password: process.env.PGPASSWORD || undefined,
    });

    try {
      await this.pool.query('SELECT 1');
      this.logger.log(`Postgres pool connected (database: ${process.env.PGDATABASE || 'check_db'})`);
    } catch (e) {
      this.logger.error(`Failed to connect to Postgres: ${e.message}`);
    }
  }

  async onModuleDestroy() {
    if (this.pool) await this.pool.end();
  }

  get client(): Pool {
    return this.pool;
  }

  // ==================== MESSAGE OPERATIONS ====================

  async saveMessage(channel: string, message: string, sourceType: string = 'telegram') {
    const { rows } = await this.pool.query(
      `INSERT INTO messages (channel, message, source_type, timestamp)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (channel, message) DO UPDATE SET channel = messages.channel
       RETURNING *`,
      [channel, message, sourceType]
    );
    return rows[0];
  }

  // ==================== SCAN OPERATIONS ====================

  async saveScan(messageId: string, analysis: any) {
    let data;
    try {
      const { rows } = await this.pool.query(
        `INSERT INTO scans (message_id, risk_score, verdict, category, emotions, entities, topics, legal_analysis, ai_response, model_used)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          messageId,
          analysis.risk_score || 0,
          analysis.verdict || 'Safe',
          analysis.category,
          JSON.stringify(analysis.emotions || {}),
          JSON.stringify(analysis.entities || {}),
          analysis.topics || [],
          JSON.stringify(analysis.legal || {}),
          JSON.stringify(analysis),
          analysis.model || 'NEXUS-9',
        ]
      );
      data = rows[0];
    } catch (error) {
      this.logger.error('Error saving scan:', error.message);
      throw error;
    }

    if (analysis.risk_score > 0.7) {
      await this.createAlert(data.id, analysis.verdict, analysis.risk_score > 0.85 ? 'critical' : 'high');
    }

    return data;
  }

  async getRecentScans(limit: number = 50) {
    let rows;
    try {
      ({ rows } = await this.pool.query(
        `SELECT s.id, s.risk_score, s.verdict, s.category, s.ai_response, s.emotions, s.created_at,
                m.channel as msg_channel, m.message as msg_message, m.timestamp as msg_timestamp
         FROM scans s
         LEFT JOIN messages m ON s.message_id = m.id
         ORDER BY s.created_at DESC
         LIMIT $1`,
        [limit]
      ));
    } catch (error) {
      this.logger.warn('Error fetching recent scans:', error.message);
      return [];
    }

    return rows.map((scan: any) => {
      const details = scan.ai_response?.details || {};
      return {
        id: scan.id,
        risk_score: scan.risk_score,
        verdict: scan.verdict,
        category: scan.category,
        text: scan.msg_message,
        message: scan.msg_message,
        channel: scan.msg_channel,
        timestamp: scan.msg_timestamp || scan.created_at,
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
    try {
      const { rows } = await this.pool.query('SELECT * FROM dashboard_stats');
      const data = rows[0];
      const totalMessages = Number(data.total_messages) || 0;
      const totalScans = Number(data.total_scans) || 0;
      return {
        total_messages: totalMessages,
        total_scans: totalScans,
        critical_threats: Number(data.critical_threats) || 0,
        high_risk: Number(data.high_risk) || 0,
        moderate_risk: Number(data.moderate_risk) || 0,
        safe: Number(data.safe) || 0,
        average_risk: Number(data.average_risk) || 0,
        active_channels: Number(data.active_channels) || 0,
        coverage: totalMessages > 0 ? ((totalScans / totalMessages) * 100).toFixed(1) : 0,
      };
    } catch (error) {
      this.logger.warn('Error fetching stats, calculating manually:', error.message);
      return this.calculateStatsManually();
    }
  }

  private async calculateStatsManually() {
    const { rows: [{ count: totalMessages }] } = await this.pool.query('SELECT COUNT(*) FROM messages');
    const { rows: [{ count: totalScans }] } = await this.pool.query('SELECT COUNT(*) FROM scans');
    const { rows: [{ count: criticalThreats }] } = await this.pool.query('SELECT COUNT(*) FROM scans WHERE risk_score > 0.7');
    const { rows: [{ avg: avgRisk }] } = await this.pool.query('SELECT AVG(risk_score) FROM scans');

    const total = Number(totalMessages) || 0;
    const scans = Number(totalScans) || 0;

    return {
      total_messages: total,
      total_scans: scans,
      critical_threats: Number(criticalThreats) || 0,
      average_risk: Number(avgRisk) || 0,
      coverage: total ? ((scans / total) * 100).toFixed(1) : 0,
    };
  }

  async getTimeline(hours: number = 24) {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    let rows;
    try {
      ({ rows } = await this.pool.query(
        `SELECT created_at, risk_score FROM scans WHERE created_at >= $1 ORDER BY created_at ASC`,
        [cutoff]
      ));
    } catch {
      return [];
    }

    const hourlyData: Record<string, { total: number; critical: number }> = {};

    rows.forEach((scan: any) => {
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
    let rows;
    try {
      ({ rows } = await this.pool.query(
        `SELECT s.id, s.risk_score, s.verdict, s.created_at, m.message as msg_message, m.channel as msg_channel
         FROM scans s
         LEFT JOIN messages m ON s.message_id = m.id
         WHERE s.risk_score > 0.7
         ORDER BY s.created_at DESC
         LIMIT $1`,
        [limit]
      ));
    } catch {
      return [];
    }

    return rows.map((scan: any) => ({
      id: scan.id,
      risk_score: scan.risk_score,
      verdict: scan.verdict,
      message: scan.msg_message ? scan.msg_message.substring(0, 100) + '...' : '',
      channel: scan.msg_channel,
      timestamp: scan.created_at,
    }));
  }

  // ==================== NEW ANALYTICS ====================

  async getSourceBreakdown() {
    let rows;
    try {
      ({ rows } = await this.pool.query('SELECT source_type FROM messages'));
    } catch {
      return [];
    }

    const breakdown: Record<string, number> = {};
    const total = rows.length;

    rows.forEach((msg: any) => {
      const source = msg.source_type || 'unknown';
      breakdown[source] = (breakdown[source] || 0) + 1;
    });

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

    let scans;
    try {
      ({ rows: scans } = await this.pool.query(
        `SELECT s.id, s.risk_score, s.entities, s.verdict, s.created_at,
                m.channel as msg_channel, m.source_type as msg_source_type, m.timestamp as msg_timestamp
         FROM scans s
         LEFT JOIN messages m ON s.message_id = m.id
         WHERE s.risk_score > $1
         ORDER BY s.created_at DESC
         LIMIT $2`,
        [minRisk, limit]
      ));
    } catch {
      return { nodes: [], links: [], stats: null, communities: [] };
    }

    const nodes = new Map<string, any>();
    const linkMap = new Map<string, any>();
    const entityTimestamps = new Map<string, Date[]>();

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

    const addLink = (source: string, target: string, riskScore: number) => {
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
        link.color = link.riskScore > 0.8 ? '#ef4444' : (link.riskScore > 0.6 ? '#fbbf24' : '#ffffff50');
      }
    };

    scans.forEach((scan: any) => {
      const channel = scan.msg_channel || 'UNKNOWN_CHANNEL';
      const timestamp = new Date(scan.created_at);
      const entities = scan.entities as any;

      addNode(channel, 'CHANNEL', 'low', 20, timestamp);

      const allEntities: string[] = [];

      if (entities && Array.isArray(entities.all)) {
        entities.all.forEach((entity: string) => {
          allEntities.push(entity);
        });
      } else if (Array.isArray(entities)) {
        entities.forEach((e: string) => allEntities.push(e));
      }

      allEntities.forEach((entity: string) => {
        if (entity.length < 3) return;

        addNode(entity, 'THREAT', scan.verdict, 10, timestamp);
        addLink(entity, channel, scan.risk_score);
      });

      for (let i = 0; i < allEntities.length; i++) {
        for (let j = i + 1; j < allEntities.length; j++) {
          addLink(allEntities[i], allEntities[j], scan.risk_score * 0.8);
        }
      }
    });

    if (includeMetrics) {
      nodes.forEach((node, id) => {
        const timestamps = entityTimestamps.get(id) || [];
        if (timestamps.length > 1) {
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
      communities: []
    };
  }

  // ==================== ALERTS ====================

  async createAlert(scanId: string, message: string, severity: string = 'high') {
    await this.pool.query(
      `INSERT INTO alerts (scan_id, message, severity) VALUES ($1, $2, $3)`,
      [scanId, message, severity]
    );
  }

  // ==================== CHANNELS ====================

  async getChannels() {
    try {
      const { rows } = await this.pool.query('SELECT * FROM channels ORDER BY created_at DESC');
      return rows;
    } catch {
      return [];
    }
  }

  async addChannel(name: string, type: string = 'telegram') {
    const { rows } = await this.pool.query(
      `INSERT INTO channels (name, type) VALUES ($1, $2) RETURNING *`,
      [name, type]
    );
    return rows[0];
  }

  async deleteChannel(id: string) {
    await this.pool.query('DELETE FROM channels WHERE id = $1', [id]);
    return { success: true };
  }

  // ==================== CONFIG ====================

  async getConfig() {
    try {
      const { rows } = await this.pool.query('SELECT key, value FROM system_config');
      const config: Record<string, any> = {};
      // jsonb columns come back already parsed by the pg driver.
      rows.forEach((row: any) => {
        config[row.key] = row.value;
      });
      return config;
    } catch {
      return {};
    }
  }

  async updateConfig(key: string, value: any) {
    await this.pool.query(
      `INSERT INTO system_config (key, value, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      [key, JSON.stringify(value)]
    );
    return { success: true };
  }

  // ==================== FEEDBACK ====================

  async submitFeedback(scanId: string, correct: boolean, correction: string) {
    await this.pool.query(
      `INSERT INTO feedback (scan_id, is_correct, correct_verdict) VALUES ($1, $2, $3)`,
      [scanId, correct, correction]
    );
    return { success: true, message: 'Feedback recorded' };
  }

  // ==================== ADMIN ====================

  async purgeAll() {
    this.logger.warn('⚠️ PURGING ALL DATA');
    await this.pool.query('DELETE FROM alerts');
    await this.pool.query('DELETE FROM feedback');
    await this.pool.query('DELETE FROM scans');
    await this.pool.query('DELETE FROM messages');
    return { success: true, message: 'Database purged' };
  }
}
