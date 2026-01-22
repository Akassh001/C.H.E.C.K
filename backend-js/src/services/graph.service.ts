import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';

@Injectable()
export class GraphService {
  constructor(private supabase: SupabaseService) { }

  async buildGraph() {
    // Fetch recent scans with message data
    const scans = await this.supabase.getRecentScans(50);

    const nodes: any[] = [];
    const links: any[] = [];
    const nodeIds = new Set<string>();

    // Helper to add node if unique
    const addNode = (id: string, group: string, label: string, size: number = 5) => {
      if (!nodeIds.has(id)) {
        nodes.push({ id, group, label, val: size });
        nodeIds.add(id);
      }
    };

    scans.forEach((scan: any) => {
      // 1. Create Node for the Scan itself
      const scanId = `scan-${scan.id}`;
      // Group by risk
      let group = 'safe';
      if (scan.risk_score > 0.7) group = 'critical';
      else if (scan.risk_score > 0.5) group = 'warning';

      addNode(scanId, group, `Scan ${scan.id.substring(0, 8)}`, 10);

      // 2. Link by Channel
      if (scan.channel) {
        const chanId = `chan-${scan.channel}`;
        addNode(chanId, 'channel', scan.channel, 8);
        links.push({ source: scanId, target: chanId });
      }

      // 3. Link by Verdict
      if (scan.verdict) {
        const verdictId = `verdict-${scan.verdict.toLowerCase().replace(/\s+/g, '-')}`;
        addNode(verdictId, 'verdict', scan.verdict, 6);
        links.push({ source: scanId, target: verdictId });
      }

      // 4. Link by Category
      if (scan.category) {
        const catId = `cat-${scan.category.toLowerCase().replace(/\s+/g, '-')}`;
        addNode(catId, 'category', scan.category, 5);
        links.push({ source: scanId, target: catId });
      }
    });

    return { nodes, links };
  }
}
