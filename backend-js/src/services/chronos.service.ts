import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';

export interface NarrativeThread {
  id: string;
  topic: string;
  messages: any[];
  velocity: number;
  evolution: string[];
  firstSeen: Date;
  lastSeen: Date;
  channels: string[];
  riskScore: number;
}

@Injectable()
export class ChronosService {
  constructor(private supabase: SupabaseService) { }

  async getNarrativeThreads(hours: number = 72): Promise<NarrativeThread[]> {
    const scans = await this.supabase.getRecentScans(200);

    // FALLBACK: Demonstration Data if DB is empty
    if (scans.length === 0) {
      return [
        {
          id: 'demo-thread-1',
          topic: 'Deception Node Breach Attempt',
          messages: [],
          velocity: 4.2,
          evolution: ['Malicious', 'Coordinated'],
          firstSeen: new Date(Date.now() - 3600000),
          lastSeen: new Date(),
          channels: ['@thehackernews', '@worldnews'],
          riskScore: 0.88
        },
        {
          id: 'demo-thread-2',
          topic: 'Election Misinfo Propagation',
          messages: [],
          velocity: 2.1,
          evolution: ['Misinformation'],
          firstSeen: new Date(Date.now() - 7200000),
          lastSeen: new Date(Date.now() - 1800000),
          channels: ['@worldnews'],
          riskScore: 0.65
        }
      ];
    }

    // Group by similarity (using topics/entities for now)
    const threads = new Map<string, NarrativeThread>();

    scans.forEach(scan => {
      // Create a narrative key based on primary topics/entities
      const topics = (scan as any).ai_response?.topics || [];
      const entities = (scan as any).entities?.all || [];
      const key = [...topics, ...entities].sort().join('|') || 'uncategorized';

      if (!threads.has(key)) {
        threads.set(key, {
          id: `thread-${Math.random().toString(36).substr(2, 9)}`,
          topic: topics[0] || entities[0] || 'Unknown Narrative',
          messages: [],
          velocity: 0,
          evolution: [],
          firstSeen: new Date(scan.timestamp),
          lastSeen: new Date(scan.timestamp),
          channels: [],
          riskScore: 0
        });
      }

      const thread = threads.get(key)!;
      thread.messages.push(scan);

      if (new Date(scan.timestamp) < thread.firstSeen) thread.firstSeen = new Date(scan.timestamp);
      if (new Date(scan.timestamp) > thread.lastSeen) thread.lastSeen = new Date(scan.timestamp);

      if (!thread.channels.includes(scan.channel)) {
        thread.channels.push(scan.channel);
      }

      thread.riskScore = Math.max(thread.riskScore, scan.risk_score);
    });

    // Calculate velocity: messages per hour over thread lifetime
    threads.forEach(thread => {
      const durationHours = (thread.lastSeen.getTime() - thread.firstSeen.getTime()) / (1000 * 60 * 60) || 1;
      thread.velocity = thread.messages.length / durationHours;

      // Determine evolution: key phrases changing over time
      thread.evolution = Array.from(new Set(thread.messages.map(m => m.verdict).filter(v => v !== 'Safe')));
    });

    return Array.from(threads.values()).sort((a, b) => b.velocity - a.velocity);
  }

  async predictHotspots(threadId: string): Promise<any[]> {
    const threads = await this.getNarrativeThreads();
    const thread = threads.find(t => t.id === threadId);

    if (!thread) return [];

    // Advanced predictive logic based on narrative momentum
    const knownChannels = ['@worldnews', '@The_firstpost', '@thehackernews', '@BBCWorld', '@CNNPolitics'];

    // Calculate momentum factor (velocity × risk)
    const momentum = thread.velocity * thread.riskScore;

    // Predict spread based on:
    // 1. Current channel overlap
    // 2. Narrative velocity
    // 3. Risk intensity
    const predicted = knownChannels
      .filter(c => !thread.channels.includes(c))
      .map(c => {
        // Higher probability if momentum is high
        const baseProbability = 0.3 + (momentum > 2 ? 0.3 : momentum * 0.15);

        // Boost probability for news channels if it's already in news channels
        let channelBoost = 0;
        if (thread.channels.some(ch => ch.includes('news') || ch.includes('BBC') || ch.includes('CNN'))) {
          if (c.toLowerCase().includes('news') || c.includes('BBC') || c.includes('CNN')) {
            channelBoost = 0.2;
          }
        }

        // Add temporal boost (narratives spreading fast are more likely to continue)
        const temporalBoost = thread.velocity > 3 ? 0.15 : 0;

        const probability = Math.min(0.95, baseProbability + channelBoost + temporalBoost);

        let reason = 'Cross-platform propagation pattern detected.';
        if (momentum > 3) {
          reason = '⚠️ High narrative momentum - rapid spread likely.';
        } else if (channelBoost > 0) {
          reason = 'Similar channel profile detected - high affinity.';
        }

        return {
          channel: c,
          probability: Math.round(probability * 1000) / 1000,
          reason,
          estimated_hours: Math.round(12 / (thread.velocity + 0.5)), // Time to spread
          confidence: momentum > 2 ? 'high' : momentum > 1 ? 'medium' : 'low'
        };
      })
      .sort((a, b) => b.probability - a.probability);

    return predicted;
  }

  /**
   * NEW: Detect narrative inflection points (momentum shifts)
   */
  async detectInflectionPoints(threadId: string): Promise<any[]> {
    const threads = await this.getNarrativeThreads();
    const thread = threads.find(t => t.id === threadId);

    if (!thread || thread.messages.length < 3) return [];

    // Sort messages by timestamp
    const sortedMessages = thread.messages.sort((a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    const inflectionPoints = [];

    // Look for significant shifts in risk score or verdict
    for (let i = 1; i < sortedMessages.length; i++) {
      const prev = sortedMessages[i - 1];
      const curr = sortedMessages[i];

      const riskDelta = Math.abs(curr.risk_score - prev.risk_score);
      const verdictChange = prev.verdict !== curr.verdict;

      if (riskDelta > 0.3 || verdictChange) {
        inflectionPoints.push({
          timestamp: curr.timestamp,
          type: riskDelta > 0.5 ? 'sharp_escalation' : verdictChange ? 'tone_shift' : 'moderate_change',
          severity: riskDelta,
          description: `${prev.verdict} → ${curr.verdict} (Δ${(riskDelta * 100).toFixed(0)}%)`,
          message: curr.text?.substring(0, 100) + '...'
        });
      }
    }

    return inflectionPoints;
  }

  /**
   * NEW: Calculate narrative momentum score
   */
  async getNarrativeMomentum(threadId?: string): Promise<any> {
    const threads = await this.getNarrativeThreads();

    if (threadId) {
      const thread = threads.find(t => t.id === threadId);
      if (!thread) return null;

      return {
        threadId: thread.id,
        topic: thread.topic,
        momentum: thread.velocity * thread.riskScore,
        velocity: thread.velocity,
        riskScore: thread.riskScore,
        status: this.getMomentumStatus(thread.velocity * thread.riskScore),
        channels: thread.channels.length
      };
    }

    // Return top 5 threads by momentum
    return threads
      .map(t => ({
        threadId: t.id,
        topic: t.topic,
        momentum: t.velocity * t.riskScore,
        velocity: t.velocity,
        riskScore: t.riskScore,
        status: this.getMomentumStatus(t.velocity * t.riskScore),
        channels: t.channels.length
      }))
      .sort((a, b) => b.momentum - a.momentum)
      .slice(0, 5);
  }

  private getMomentumStatus(momentum: number): string {
    if (momentum > 3) return 'critical';
    if (momentum > 2) return 'high';
    if (momentum > 1) return 'moderate';
    return 'low';
  }

  async getTemporalPulse() {
    const scans = await this.supabase.getRecentScans(100);
    const pulse = scans.reduce((acc: any, scan) => {
      const hour = new Date(scan.timestamp).getHours();
      acc[hour] = (acc[hour] || 0) + scan.risk_score;
      return acc;
    }, {});

    return Object.entries(pulse).map(([hour, intensity]) => ({
      hour: parseInt(hour),
      intensity: (intensity as number) / 10 // Normalized
    }));
  }
}
