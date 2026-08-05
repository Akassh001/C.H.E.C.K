import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { PostgresService } from './postgres.service';

interface GeoLookup {
  ip: string;
  lat: number;
  lon: number;
  city: string;
  country: string;
}

export interface GeoThreat {
  ip: string;
  lat: number;
  lon: number;
  city: string;
  country: string;
  scan_count: number;
  max_risk_score: number;
  latest_verdict: string;
  latest_message: string;
  latest_channel: string;
  latest_timestamp: string;
}

/**
 * Geolocates real IP addresses extracted from real scanned message content
 * (EntityService.extractIPs, stored in scans.ai_response.extracted.ips).
 * No fabricated coordinates — an IP with no scans behind it never appears.
 */
@Injectable()
export class GeoThreatService {
  private readonly logger = new Logger(GeoThreatService.name);
  private geoCache = new Map<string, GeoLookup>();

  constructor(private readonly db: PostgresService) { }

  private isPrivateIP(ip: string): boolean {
    return /^(10\.|127\.|192\.168\.|169\.254\.)/.test(ip) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
  }

  private async geolocateBatch(ips: string[]): Promise<void> {
    const uncached = ips.filter(ip => !this.geoCache.has(ip) && !this.isPrivateIP(ip));
    if (uncached.length === 0) return;

    // ip-api.com free batch endpoint: up to 100 IPs per request, no API key.
    const chunks: string[][] = [];
    for (let i = 0; i < uncached.length; i += 100) chunks.push(uncached.slice(i, i + 100));

    for (const chunk of chunks) {
      try {
        const { data } = await axios.post(
          'http://ip-api.com/batch?fields=status,lat,lon,city,country,query',
          chunk.map(ip => ({ query: ip })),
          { timeout: 5000 }
        );
        for (const entry of data) {
          if (entry.status === 'success') {
            this.geoCache.set(entry.query, {
              ip: entry.query,
              lat: entry.lat,
              lon: entry.lon,
              city: entry.city || 'Unknown',
              country: entry.country || 'Unknown',
            });
          }
        }
      } catch (e) {
        this.logger.warn(`IP geolocation batch failed: ${e.message}`);
      }
    }
  }

  async getGeoThreats(limit: number = 200): Promise<GeoThreat[]> {
    const { rows } = await this.db.client.query(
      `SELECT s.risk_score, s.verdict, s.ai_response, s.created_at, m.channel, m.message
       FROM scans s
       LEFT JOIN messages m ON s.message_id = m.id
       WHERE jsonb_array_length(COALESCE(s.ai_response->'extracted'->'ips', '[]'::jsonb)) > 0
       ORDER BY s.created_at DESC
       LIMIT $1`,
      [limit]
    );

    if (rows.length === 0) return [];

    // Aggregate per-IP across all matching scans
    const perIp = new Map<string, { scans: typeof rows }>();
    for (const row of rows) {
      const ips: string[] = row.ai_response?.extracted?.ips || [];
      for (const ip of ips) {
        if (this.isPrivateIP(ip)) continue;
        if (!perIp.has(ip)) perIp.set(ip, { scans: [] });
        perIp.get(ip)!.scans.push(row);
      }
    }

    await this.geolocateBatch([...perIp.keys()]);

    const results: GeoThreat[] = [];
    for (const [ip, { scans }] of perIp.entries()) {
      const geo = this.geoCache.get(ip);
      if (!geo) continue; // No fabricated placement for IPs we couldn't actually geolocate

      const latest = scans[0]; // already ordered DESC by created_at
      results.push({
        ip,
        lat: geo.lat,
        lon: geo.lon,
        city: geo.city,
        country: geo.country,
        scan_count: scans.length,
        max_risk_score: Math.max(...scans.map(s => s.risk_score)),
        latest_verdict: latest.verdict,
        latest_message: latest.message,
        latest_channel: latest.channel,
        latest_timestamp: latest.created_at,
      });
    }

    return results;
  }
}
