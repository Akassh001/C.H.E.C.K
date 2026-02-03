import { Injectable } from '@nestjs/common';

export interface NetworkNode {
  id: string;
  type: string;
  val: number;
  group?: number;
  risk?: string;
  metrics?: NodeMetrics;
  temporal?: TemporalData;
}

export interface NetworkLink {
  source: string;
  target: string;
  weight: number;
  color?: string;
  type?: string;
}

export interface NodeMetrics {
  degree: number;
  betweenness: number;
  pageRank: number;
  clustering: number;
  community?: number;
}

export interface TemporalData {
  firstSeen: Date;
  lastSeen: Date;
  frequency: number;
  trend: 'increasing' | 'decreasing' | 'stable';
}

export interface CommunityInfo {
  id: number;
  members: string[];
  size: number;
  density: number;
  riskLevel: 'high' | 'medium' | 'low';
}

/**
 * NetworkAnalyticsService
 * Provides advanced graph analytics and community detection
 */
@Injectable()
export class NetworkAnalyticsService {

  /**
   * Calculate degree centrality (number of connections)
   */
  calculateDegreeCentrality(nodes: NetworkNode[], links: NetworkLink[]): Map<string, number> {
    const degrees = new Map<string, number>();

    nodes.forEach(node => degrees.set(node.id, 0));

    links.forEach(link => {
      const sourceId = typeof link.source === 'string' ? link.source : (link.source as any).id;
      const targetId = typeof link.target === 'string' ? link.target : (link.target as any).id;

      degrees.set(sourceId, (degrees.get(sourceId) || 0) + 1);
      degrees.set(targetId, (degrees.get(targetId) || 0) + 1);
    });

    return degrees;
  }

  /**
   * Calculate betweenness centrality (importance in network paths)
   * Simplified implementation using shortest path counting
   */
  calculateBetweennessCentrality(nodes: NetworkNode[], links: NetworkLink[]): Map<string, number> {
    const betweenness = new Map<string, number>();
    nodes.forEach(node => betweenness.set(node.id, 0));

    // Build adjacency list
    const adjacency = this.buildAdjacencyList(nodes, links);

    // For each pair of nodes, find shortest paths
    for (let s = 0; s < nodes.length; s++) {
      for (let t = s + 1; t < nodes.length; t++) {
        const source = nodes[s].id;
        const target = nodes[t].id;

        // BFS to find all shortest paths
        const paths = this.findAllShortestPaths(source, target, adjacency);

        // Count how many paths go through each node
        paths.forEach(path => {
          for (let i = 1; i < path.length - 1; i++) {
            betweenness.set(path[i], (betweenness.get(path[i]) || 0) + 1 / paths.length);
          }
        });
      }
    }

    // Normalize
    const max = Math.max(...Array.from(betweenness.values()));
    if (max > 0) {
      betweenness.forEach((value, key) => {
        betweenness.set(key, value / max);
      });
    }

    return betweenness;
  }

  /**
   * Calculate PageRank (importance based on connections from important nodes)
   */
  calculatePageRank(nodes: NetworkNode[], links: NetworkLink[], iterations: number = 20, dampingFactor: number = 0.85): Map<string, number> {
    const pageRank = new Map<string, number>();
    const outLinks = new Map<string, string[]>();

    // Initialize
    const initialRank = 1 / nodes.length;
    nodes.forEach(node => {
      pageRank.set(node.id, initialRank);
      outLinks.set(node.id, []);
    });

    // Build outlinks map
    links.forEach(link => {
      const sourceId = typeof link.source === 'string' ? link.source : (link.source as any).id;
      const targetId = typeof link.target === 'string' ? link.target : (link.target as any).id;

      const out = outLinks.get(sourceId) || [];
      out.push(targetId);
      outLinks.set(sourceId, out);
    });

    // Iterative calculation
    for (let iter = 0; iter < iterations; iter++) {
      const newRanks = new Map<string, number>();

      nodes.forEach(node => {
        let rank = (1 - dampingFactor) / nodes.length;

        // Sum contributions from incoming links
        nodes.forEach(other => {
          const outLinksFromOther = outLinks.get(other.id) || [];
          if (outLinksFromOther.includes(node.id) && outLinksFromOther.length > 0) {
            rank += dampingFactor * (pageRank.get(other.id) || 0) / outLinksFromOther.length;
          }
        });

        newRanks.set(node.id, rank);
      });

      // Update ranks
      newRanks.forEach((rank, id) => pageRank.set(id, rank));
    }

    return pageRank;
  }

  /**
   * Detect communities using a simplified Louvain-like algorithm
   */
  detectCommunities(nodes: NetworkNode[], links: NetworkLink[]): Map<string, number> {
    const communities = new Map<string, number>();

    // Initialize each node in its own community
    nodes.forEach((node, idx) => communities.set(node.id, idx));

    // Build adjacency list with weights
    const adjacency = new Map<string, Map<string, number>>();
    nodes.forEach(node => adjacency.set(node.id, new Map()));

    links.forEach(link => {
      const sourceId = typeof link.source === 'string' ? link.source : (link.source as any).id;
      const targetId = typeof link.target === 'string' ? link.target : (link.target as any).id;
      const weight = link.weight || 1;

      adjacency.get(sourceId)?.set(targetId, weight);
      adjacency.get(targetId)?.set(sourceId, weight);
    });

    // Iterative community merging (simplified)
    let improved = true;
    let iterations = 0;
    const maxIterations = 10;

    while (improved && iterations < maxIterations) {
      improved = false;
      iterations++;

      for (const node of nodes) {
        const currentCommunity = communities.get(node.id);
        const neighbors = adjacency.get(node.id) || new Map();

        // Count connections to each neighboring community
        const communityWeights = new Map<number, number>();
        neighbors.forEach((weight, neighborId) => {
          const neighborCommunity = communities.get(neighborId);
          if (neighborCommunity !== undefined) {
            communityWeights.set(
              neighborCommunity,
              (communityWeights.get(neighborCommunity) || 0) + weight
            );
          }
        });

        // Find best community
        let bestCommunity = currentCommunity;
        let bestWeight = communityWeights.get(currentCommunity) || 0;

        communityWeights.forEach((weight, community) => {
          if (weight > bestWeight) {
            bestWeight = weight;
            bestCommunity = community;
          }
        });

        // Move to best community if different
        if (bestCommunity !== currentCommunity) {
          communities.set(node.id, bestCommunity!);
          improved = true;
        }
      }
    }

    // Relabel communities to be sequential
    const uniqueCommunities = new Set(communities.values());
    const communityMap = new Map<number, number>();
    Array.from(uniqueCommunities).forEach((oldId, newId) => {
      communityMap.set(oldId, newId);
    });

    communities.forEach((oldId, nodeId) => {
      communities.set(nodeId, communityMap.get(oldId)!);
    });

    return communities;
  }

  /**
   * Find shortest path between two nodes (Dijkstra's algorithm)
   */
  findShortestPath(source: string, target: string, nodes: NetworkNode[], links: NetworkLink[]): string[] {
    const adjacency = this.buildAdjacencyList(nodes, links);
    const distances = new Map<string, number>();
    const previous = new Map<string, string | null>();
    const unvisited = new Set<string>();

    // Initialize
    nodes.forEach(node => {
      distances.set(node.id, Infinity);
      previous.set(node.id, null);
      unvisited.add(node.id);
    });
    distances.set(source, 0);

    while (unvisited.size > 0) {
      // Find unvisited node with minimum distance
      let current: string | null = null;
      let minDist = Infinity;
      unvisited.forEach(nodeId => {
        const dist = distances.get(nodeId) || Infinity;
        if (dist < minDist) {
          minDist = dist;
          current = nodeId;
        }
      });

      if (current === null || current === target) break;

      unvisited.delete(current);

      // Update distances to neighbors
      const neighbors = adjacency.get(current) || [];
      neighbors.forEach(neighbor => {
        if (unvisited.has(neighbor)) {
          const alt = (distances.get(current!) || 0) + 1;
          if (alt < (distances.get(neighbor) || Infinity)) {
            distances.set(neighbor, alt);
            previous.set(neighbor, current);
          }
        }
      });
    }

    // Reconstruct path
    const path: string[] = [];
    let current: string | null = target;

    while (current !== null) {
      path.unshift(current);
      current = previous.get(current) || null;
    }

    return path.length > 0 && path[0] === source ? path : [];
  }

  /**
   * Get community information
   */
  getCommunityInfo(nodes: NetworkNode[], links: NetworkLink[], communities: Map<string, number>): CommunityInfo[] {
    const communityGroups = new Map<number, string[]>();

    communities.forEach((communityId, nodeId) => {
      if (!communityGroups.has(communityId)) {
        communityGroups.set(communityId, []);
      }
      communityGroups.get(communityId)!.push(nodeId);
    });

    const communityInfos: CommunityInfo[] = [];

    communityGroups.forEach((members, communityId) => {
      // Calculate internal vs external links
      let internalLinks = 0;
      let possibleLinks = (members.length * (members.length - 1)) / 2;

      links.forEach(link => {
        const sourceId = typeof link.source === 'string' ? link.source : (link.source as any).id;
        const targetId = typeof link.target === 'string' ? link.target : (link.target as any).id;

        if (members.includes(sourceId) && members.includes(targetId)) {
          internalLinks++;
        }
      });

      const density = possibleLinks > 0 ? internalLinks / possibleLinks : 0;

      // Calculate risk level based on member types
      const threatNodes = members.filter(id => {
        const node = nodes.find(n => n.id === id);
        return node?.type === 'THREAT';
      });

      let riskLevel: 'high' | 'medium' | 'low' = 'low';
      if (threatNodes.length / members.length > 0.5) {
        riskLevel = 'high';
      } else if (threatNodes.length > 0) {
        riskLevel = 'medium';
      }

      communityInfos.push({
        id: communityId,
        members,
        size: members.length,
        density,
        riskLevel
      });
    });

    return communityInfos.sort((a, b) => b.size - a.size);
  }

  /**
   * Helper: Build adjacency list
   */
  private buildAdjacencyList(nodes: NetworkNode[], links: NetworkLink[]): Map<string, string[]> {
    const adjacency = new Map<string, string[]>();
    nodes.forEach(node => adjacency.set(node.id, []));

    links.forEach(link => {
      const sourceId = typeof link.source === 'string' ? link.source : (link.source as any).id;
      const targetId = typeof link.target === 'string' ? link.target : (link.target as any).id;

      adjacency.get(sourceId)?.push(targetId);
      adjacency.get(targetId)?.push(sourceId);
    });

    return adjacency;
  }

  /**
   * Helper: Find all shortest paths using BFS
   */
  private findAllShortestPaths(source: string, target: string, adjacency: Map<string, string[]>): string[][] {
    const queue: Array<{ node: string; path: string[] }> = [{ node: source, path: [source] }];
    const visited = new Set<string>();
    const allPaths: string[][] = [];
    let shortestLength = Infinity;

    while (queue.length > 0) {
      const { node, path } = queue.shift()!;

      if (path.length > shortestLength) break;

      if (node === target) {
        if (path.length < shortestLength) {
          shortestLength = path.length;
          allPaths.length = 0;
          allPaths.push(path);
        } else if (path.length === shortestLength) {
          allPaths.push(path);
        }
        continue;
      }

      if (visited.has(node)) continue;
      visited.add(node);

      const neighbors = adjacency.get(node) || [];
      neighbors.forEach(neighbor => {
        if (!path.includes(neighbor)) {
          queue.push({ node: neighbor, path: [...path, neighbor] });
        }
      });
    }

    return allPaths;
  }

  /**
   * Calculate network statistics
   */
  calculateNetworkStats(nodes: NetworkNode[], links: NetworkLink[]): any {
    const avgDegree = links.length * 2 / nodes.length;
    const maxPossibleLinks = (nodes.length * (nodes.length - 1)) / 2;
    const density = maxPossibleLinks > 0 ? links.length / maxPossibleLinks : 0;

    return {
      nodeCount: nodes.length,
      linkCount: links.length,
      averageDegree: avgDegree.toFixed(2),
      density: (density * 100).toFixed(2) + '%',
      isolatedNodes: nodes.filter(node => {
        return !links.some(link => {
          const sourceId = typeof link.source === 'string' ? link.source : (link.source as any).id;
          const targetId = typeof link.target === 'string' ? link.target : (link.target as any).id;
          return sourceId === node.id || targetId === node.id;
        });
      }).length
    };
  }
}
