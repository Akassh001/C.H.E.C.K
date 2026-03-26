import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// =============================================================
// INTERFACES
// =============================================================

/** A single chromosome value in the genome */
export interface Chromosome {
  locus: string;         // e.g., 'CONTENT', 'STYLOMETRIC', 'EMOTION', 'BEHAVIORAL', 'LINGUISTIC'
  alleles: string[];     // e.g., ['VIO', 'SCM'] for content, ['HI_ENT', 'LOW_DIV'] for style
  raw_values: Record<string, number>;  // Numerical features for distance calculation
}

/** Full genome for a threat */
export interface ThreatGenome {
  id: string;            // genome-XXXX
  scan_id: string;       // Reference to original scan
  dna_string: string;    // Human-readable genome: "C:VIO-SCM|S:HI-ENT|E:FER-URG|B:TEL-HI|L:SHT"
  chromosomes: Chromosome[];
  feature_vector: number[];  // Numerical vector for distance calculations
  timestamp: string;
  channel: string;
  risk_score: number;
  family_id?: string;    // Assigned after phylogenetic clustering
}

/** A threat family (clade) */
export interface ThreatFamily {
  id: string;            // family-XXXX
  label: string;         // Auto-generated label: "VIO-TEL Strain"
  patient_zero_id: string;
  member_count: number;
  members: string[];     // genome IDs
  avg_risk: number;
  platforms: string[];
  first_seen: string;
  last_seen: string;
  mutations: ThreatMutation[];
}

/** A mutation between two related threats */
export interface ThreatMutation {
  from_genome: string;
  to_genome: string;
  type: string;          // PLATFORM_DRIFT, EMOTION_ESCALATION, KEYWORD_MUTATION, etc.
  description: string;
  timestamp: string;
}

/** Phylogenetic tree node */
export interface PhyloNode {
  id: string;
  type: 'leaf' | 'internal';
  genome?: ThreatGenome;
  children: PhyloNode[];
  distance: number;      // Branch length
  family_id?: string;
}

// =============================================================
// GENOME SERVICE
// =============================================================

@Injectable()
export class GenomeService implements OnModuleInit {
  private readonly logger = new Logger(GenomeService.name);
  private genomes: Map<string, ThreatGenome> = new Map();
  private families: Map<string, ThreatFamily> = new Map();
  private readonly dbPath = path.resolve(process.cwd(), 'genome_db.json');

  // Threat category keywords for chromosome encoding
  private readonly CATEGORY_MARKERS: Record<string, string[]> = {
    VIO: ['violence', 'attack', 'kill', 'bomb', 'weapon', 'assault', 'murder', 'terrorist', 'shoot', 'stab'],
    SCM: ['scam', 'fraud', 'phishing', 'money', 'prize', 'winner', 'free', 'giveaway', 'invest', 'crypto'],
    PRO: ['propaganda', 'regime', 'revolution', 'movement', 'uprising', 'protest', 'war', 'liberation'],
    HAT: ['hate', 'racist', 'slur', 'supremacy', 'inferior', 'degenerate', 'subhuman', 'genocide'],
    MIS: ['fake', 'hoax', 'conspiracy', 'cover-up', 'truth', 'mainstream', 'sheep', 'wake up', 'plandemic'],
    MAL: ['malware', 'trojan', 'exploit', 'vulnerability', 'payload', 'backdoor', 'rootkit', 'ransomware'],
    EXT: ['extortion', 'blackmail', 'ransom', 'leak', 'expose', 'unless you', 'deadline', 'consequences'],
  };

  // Platform identifiers for behavioral chromosome
  private readonly PLATFORM_CODES: Record<string, string> = {
    telegram: 'TEL',
    discord: 'DIS',
    reddit: 'RED',
    twitter: 'XTW',
    x: 'XTW',
    bluesky: 'BSK',
    rss: 'RSS',
    web: 'WEB',
    manual: 'MAN',
  };

  constructor(private readonly supabase: SupabaseService) { }

  onModuleInit() {
    this.loadDatabase();
    this.logger.log(`[GENOME] Database loaded: ${this.genomes.size} genomes, ${this.families.size} families`);
  }

  // =============================================================
  // CORE: ENCODE GENOME
  // =============================================================

  /**
   * Encode a scan result into a Threat Genome
   */
  encodeGenome(scanData: any): ThreatGenome {
    const text = scanData.message || scanData.text || '';
    const lower = text.toLowerCase();

    // --- CHROMOSOME 1: CONTENT (C) ---
    const contentAlleles: string[] = [];
    const contentValues: Record<string, number> = {};

    for (const [marker, keywords] of Object.entries(this.CATEGORY_MARKERS)) {
      const matchCount = keywords.filter(kw => lower.includes(kw)).length;
      contentValues[marker] = matchCount;
      if (matchCount > 0) contentAlleles.push(marker);
    }
    if (contentAlleles.length === 0) contentAlleles.push('BEN'); // Benign

    const contentChromosome: Chromosome = {
      locus: 'CONTENT',
      alleles: contentAlleles,
      raw_values: contentValues,
    };

    // --- CHROMOSOME 2: STYLOMETRIC (S) ---
    const words = lower.split(/\s+/).filter(w => w.length > 0);
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const avgWordLen = words.length > 0 ? words.reduce((a, w) => a + w.length, 0) / words.length : 0;
    const avgSentLen = sentences.length > 0 ? words.length / sentences.length : 0;
    const uniqueWords = new Set(words.map(w => w.toLowerCase()));
    const ttr = words.length > 0 ? uniqueWords.size / words.length : 0; // Type-Token Ratio
    const entropy = this.calculateEntropy(words);

    const styleAlleles: string[] = [];
    if (entropy > 4.5) styleAlleles.push('HI_ENT');
    else if (entropy > 3.0) styleAlleles.push('MD_ENT');
    else styleAlleles.push('LO_ENT');

    if (ttr > 0.7) styleAlleles.push('HI_DIV');
    else if (ttr > 0.4) styleAlleles.push('MD_DIV');
    else styleAlleles.push('LO_DIV');

    if (avgSentLen > 20) styleAlleles.push('LNG_SEN');
    else if (avgSentLen > 10) styleAlleles.push('MED_SEN');
    else styleAlleles.push('SHT_SEN');

    const styleChromosome: Chromosome = {
      locus: 'STYLOMETRIC',
      alleles: styleAlleles,
      raw_values: { entropy, ttr, avg_word_len: avgWordLen, avg_sent_len: avgSentLen },
    };

    // --- CHROMOSOME 3: EMOTION (E) ---
    const emotionAlleles: string[] = [];
    const emotionValues: Record<string, number> = {};

    // Extract from scan emotions
    const emotions = scanData.emotions || {};
    const emotionScores = typeof emotions === 'string' ? {} : (emotions.scores || emotions);

    // Map emotion scores to alleles
    const emotionMap: Record<string, string> = {
      fear: 'FER', anger: 'ANG', joy: 'JOY', sadness: 'SAD',
      surprise: 'SUR', disgust: 'DIS', trust: 'TRU', anticipation: 'ANT',
    };

    for (const [emotion, code] of Object.entries(emotionMap)) {
      const score = emotionScores[emotion] || 0;
      emotionValues[emotion] = typeof score === 'number' ? score : 0;
      if (typeof score === 'number' && score > 0.3) emotionAlleles.push(code);
    }

    // Also check psych vector from HazardService
    if (scanData.ai_response?.psych_vector) {
      const pv = scanData.ai_response.psych_vector;
      if (pv.fear > 50) { emotionAlleles.push('FER'); emotionValues.fear = Math.max(emotionValues.fear || 0, pv.fear / 100); }
      if (pv.urgency > 50) { emotionAlleles.push('URG'); emotionValues.urgency = pv.urgency / 100; }
      if (pv.anger > 50) { emotionAlleles.push('ANG'); emotionValues.anger = Math.max(emotionValues.anger || 0, pv.anger / 100); }
      if (pv.manipulation > 50) { emotionAlleles.push('MAN'); emotionValues.manipulation = pv.manipulation / 100; }
    }

    if (emotionAlleles.length === 0) emotionAlleles.push('NEU'); // Neutral

    const emotionChromosome: Chromosome = {
      locus: 'EMOTION',
      alleles: [...new Set(emotionAlleles)],
      raw_values: emotionValues,
    };

    // --- CHROMOSOME 4: BEHAVIORAL (B) ---
    const channel = (scanData.channel || 'unknown').toLowerCase();
    const platformCode = this.PLATFORM_CODES[channel] || this.detectPlatform(channel);
    const riskScore = scanData.risk_score || 0;

    let riskAllele = 'SAF';
    if (riskScore > 0.7) riskAllele = 'CRT';
    else if (riskScore > 0.5) riskAllele = 'HIG';
    else if (riskScore > 0.3) riskAllele = 'MOD';
    else if (riskScore > 0.15) riskAllele = 'LOW';

    const behaviorChromosome: Chromosome = {
      locus: 'BEHAVIORAL',
      alleles: [platformCode, riskAllele],
      raw_values: { risk_score: riskScore, text_length: text.length, word_count: words.length },
    };

    // --- CHROMOSOME 5: LINGUISTIC (L) ---
    const linguisticAlleles: string[] = [];
    const capsRatio = text.length > 0 ? (text.match(/[A-Z]/g) || []).length / text.length : 0;
    const punctDensity = text.length > 0 ? (text.match(/[!?.,;:]/g) || []).length / text.length : 0;
    const hasUrls = /https?:\/\/|www\./i.test(text);
    const hasEmoji = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}]/u.test(text);

    if (capsRatio > 0.5) linguisticAlleles.push('CAPS');
    if (punctDensity > 0.1) linguisticAlleles.push('HPNC');
    if (hasUrls) linguisticAlleles.push('URLS');
    if (hasEmoji) linguisticAlleles.push('EMOJ');
    if (words.length < 10) linguisticAlleles.push('BREV');
    else if (words.length > 50) linguisticAlleles.push('VERB');
    else linguisticAlleles.push('NORM');

    const linguisticChromosome: Chromosome = {
      locus: 'LINGUISTIC',
      alleles: linguisticAlleles.length > 0 ? linguisticAlleles : ['NORM'],
      raw_values: { caps_ratio: capsRatio, punct_density: punctDensity, has_urls: hasUrls ? 1 : 0 },
    };

    // --- BUILD GENOME ---
    const chromosomes = [
      contentChromosome,
      styleChromosome,
      emotionChromosome,
      behaviorChromosome,
      linguisticChromosome,
    ];

    // Build DNA string (human-readable)
    const dnaString = chromosomes
      .map(c => `${c.locus[0]}:${c.alleles.join('-')}`)
      .join('|');

    // Build numerical feature vector for distance calculations
    const featureVector = this.buildFeatureVector(chromosomes);

    const genome: ThreatGenome = {
      id: `genome-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      scan_id: scanData.id || 'unknown',
      dna_string: dnaString,
      chromosomes,
      feature_vector: featureVector,
      timestamp: scanData.created_at || scanData.timestamp || new Date().toISOString(),
      channel: scanData.channel || 'unknown',
      risk_score: riskScore,
    };

    // Store and cluster
    this.genomes.set(genome.id, genome);
    this.saveDatabase();

    return genome;
  }

  // =============================================================
  // PHYLOGENETIC TREE (UPGMA Algorithm)
  // =============================================================

  /**
   * Build a phylogenetic tree from all genomes using UPGMA clustering
   */
  buildPhylogeneticTree(hours: number = 72): { tree: PhyloNode; families: ThreatFamily[] } {
    const cutoff = new Date(Date.now() - hours * 3600 * 1000);
    const recentGenomes = Array.from(this.genomes.values())
      .filter(g => new Date(g.timestamp) >= cutoff)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    if (recentGenomes.length < 2) {
      return {
        tree: {
          id: 'root',
          type: 'internal',
          children: recentGenomes.map(g => ({ id: g.id, type: 'leaf' as const, genome: g, children: [], distance: 0 })),
          distance: 0,
        },
        families: Array.from(this.families.values()),
      };
    }

    // Step 1: Build distance matrix
    const n = recentGenomes.length;
    const distMatrix: number[][] = Array(n).fill(null).map(() => Array(n).fill(0));

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dist = this.calculateGeneticDistance(recentGenomes[i], recentGenomes[j]);
        distMatrix[i][j] = dist;
        distMatrix[j][i] = dist;
      }
    }

    // Step 2: UPGMA clustering
    const tree = this.upgma(recentGenomes, distMatrix);

    // Step 3: Extract families from clusters
    const families = this.extractFamilies(tree, recentGenomes);

    return { tree, families };
  }

  /**
   * UPGMA (Unweighted Pair Group Method with Arithmetic Mean)
   * Standard algorithm for building phylogenetic trees
   */
  private upgma(genomes: ThreatGenome[], distMatrix: number[][]): PhyloNode {
    const n = genomes.length;

    // Create initial leaf nodes
    type Cluster = { node: PhyloNode; members: number[]; height: number };
    let clusters: Cluster[] = genomes.map((g, i) => ({
      node: { id: g.id, type: 'leaf' as const, genome: g, children: [], distance: 0 },
      members: [i],
      height: 0,
    }));

    // Working distance matrix (copy)
    const dm: number[][] = distMatrix.map(row => [...row]);

    while (clusters.length > 2) {
      // Find closest pair
      let minDist = Infinity;
      let minI = 0;
      let minJ = 1;

      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          const avgDist = this.averageDistance(clusters[i].members, clusters[j].members, distMatrix);
          if (avgDist < minDist) {
            minDist = avgDist;
            minI = i;
            minJ = j;
          }
        }
      }

      // Merge closest pair
      const newHeight = minDist / 2;
      const merged: Cluster = {
        node: {
          id: `node-${crypto.randomBytes(3).toString('hex')}`,
          type: 'internal',
          children: [clusters[minI].node, clusters[minJ].node],
          distance: newHeight,
        },
        members: [...clusters[minI].members, ...clusters[minJ].members],
        height: newHeight,
      };

      // Update branch lengths
      clusters[minI].node.distance = newHeight - clusters[minI].height;
      clusters[minJ].node.distance = newHeight - clusters[minJ].height;

      // Remove old clusters and add merged
      clusters = clusters.filter((_, i) => i !== minI && i !== minJ);
      clusters.push(merged);
    }

    // Final merge of last two clusters
    if (clusters.length === 2) {
      const finalDist = this.averageDistance(clusters[0].members, clusters[1].members, distMatrix);
      const finalHeight = finalDist / 2;
      clusters[0].node.distance = finalHeight - clusters[0].height;
      clusters[1].node.distance = finalHeight - clusters[1].height;

      return {
        id: 'root',
        type: 'internal',
        children: [clusters[0].node, clusters[1].node],
        distance: 0,
      };
    }

    return clusters[0]?.node || { id: 'root', type: 'internal', children: [], distance: 0 };
  }

  private averageDistance(members1: number[], members2: number[], distMatrix: number[][]): number {
    let total = 0;
    let count = 0;
    for (const i of members1) {
      for (const j of members2) {
        total += distMatrix[i][j];
        count++;
      }
    }
    return count > 0 ? total / count : 0;
  }

  // =============================================================
  // GENETIC DISTANCE
  // =============================================================

  /**
   * Calculate genetic distance between two genomes (0 = identical, 1 = completely different)
   */
  calculateGeneticDistance(g1: ThreatGenome, g2: ThreatGenome): number {
    const v1 = g1.feature_vector;
    const v2 = g2.feature_vector;

    if (v1.length !== v2.length || v1.length === 0) return 1;

    // Euclidean distance normalized to [0, 1]
    let sumSqDiff = 0;
    let maxPossible = 0;
    for (let i = 0; i < v1.length; i++) {
      sumSqDiff += (v1[i] - v2[i]) ** 2;
      maxPossible += 1; // Since values are normalized 0-1
    }

    const euclidean = Math.sqrt(sumSqDiff) / Math.sqrt(maxPossible);

    // Also factor in allele similarity (Jaccard)
    const alleles1 = new Set(g1.chromosomes.flatMap(c => c.alleles));
    const alleles2 = new Set(g2.chromosomes.flatMap(c => c.alleles));
    const intersection = new Set([...alleles1].filter(a => alleles2.has(a)));
    const union = new Set([...alleles1, ...alleles2]);
    const jaccard = union.size > 0 ? 1 - (intersection.size / union.size) : 1;

    // Weighted combination: 60% numerical distance + 40% allele distance
    return Math.min(1, euclidean * 0.6 + jaccard * 0.4);
  }

  // =============================================================
  // FAMILY EXTRACTION & MUTATION TRACKING
  // =============================================================

  /**
   * Extract threat families from phylogenetic tree using distance threshold
   */
  private extractFamilies(tree: PhyloNode, genomes: ThreatGenome[]): ThreatFamily[] {
    const FAMILY_THRESHOLD = 0.35; // Genetic distance threshold for family membership
    this.families.clear();

    // Simple approach: group genomes by proximity
    const assigned = new Set<string>();
    const familyGroups: ThreatGenome[][] = [];

    for (let i = 0; i < genomes.length; i++) {
      if (assigned.has(genomes[i].id)) continue;

      const family: ThreatGenome[] = [genomes[i]];
      assigned.add(genomes[i].id);

      for (let j = i + 1; j < genomes.length; j++) {
        if (assigned.has(genomes[j].id)) continue;
        const dist = this.calculateGeneticDistance(genomes[i], genomes[j]);
        if (dist < FAMILY_THRESHOLD) {
          family.push(genomes[j]);
          assigned.add(genomes[j].id);
        }
      }

      if (family.length >= 1) {
        familyGroups.push(family);
      }
    }

    // Build ThreatFamily objects
    for (const group of familyGroups) {
      const sorted = group.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const patientZero = sorted[0];
      const platforms = [...new Set(group.map(g => g.channel))];
      const avgRisk = group.reduce((a, g) => a + g.risk_score, 0) / group.length;

      // Determine label from dominant content alleles
      const allContentAlleles = group.flatMap(g =>
        g.chromosomes.find(c => c.locus === 'CONTENT')?.alleles || []
      );
      const dominantAllele = this.mode(allContentAlleles) || 'UNK';
      const dominantPlatform = this.mode(platforms) || 'UNK';

      const familyId = `family-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      // Detect mutations between consecutive family members
      const mutations: ThreatMutation[] = [];
      for (let i = 1; i < sorted.length; i++) {
        const muts = this.detectMutations(sorted[i - 1], sorted[i]);
        mutations.push(...muts);
      }

      const family: ThreatFamily = {
        id: familyId,
        label: `${dominantAllele}-${dominantPlatform} Strain`,
        patient_zero_id: patientZero.id,
        member_count: group.length,
        members: group.map(g => g.id),
        avg_risk: Math.round(avgRisk * 100) / 100,
        platforms,
        first_seen: patientZero.timestamp,
        last_seen: sorted[sorted.length - 1].timestamp,
        mutations,
      };

      this.families.set(familyId, family);

      // Assign family_id to genomes
      group.forEach(g => {
        g.family_id = familyId;
      });
    }

    this.saveDatabase();
    return Array.from(this.families.values());
  }

  /**
   * Detect mutations between two related genomes
   */
  private detectMutations(from: ThreatGenome, to: ThreatGenome): ThreatMutation[] {
    const mutations: ThreatMutation[] = [];

    // Check each chromosome for changes
    for (let i = 0; i < from.chromosomes.length; i++) {
      const fromC = from.chromosomes[i];
      const toC = to.chromosomes[i];
      if (!fromC || !toC) continue;

      const fromAlleles = new Set(fromC.alleles);
      const toAlleles = new Set(toC.alleles);
      const newAlleles = [...toAlleles].filter(a => !fromAlleles.has(a));
      const lostAlleles = [...fromAlleles].filter(a => !toAlleles.has(a));

      if (newAlleles.length === 0 && lostAlleles.length === 0) continue;

      switch (fromC.locus) {
        case 'CONTENT':
          if (newAlleles.length > 0 || lostAlleles.length > 0) {
            mutations.push({
              from_genome: from.id,
              to_genome: to.id,
              type: 'CATEGORY_SHIFT',
              description: `Content markers: lost [${lostAlleles.join(',')}] gained [${newAlleles.join(',')}]`,
              timestamp: to.timestamp,
            });
          }
          break;

        case 'STYLOMETRIC':
          mutations.push({
            from_genome: from.id,
            to_genome: to.id,
            type: 'COMPLEXITY_EVOLUTION',
            description: `Stylometric shift: ${fromC.alleles.join('-')} → ${toC.alleles.join('-')}`,
            timestamp: to.timestamp,
          });
          break;

        case 'EMOTION':
          const escalated = newAlleles.some(a => ['FER', 'ANG', 'URG', 'MAN'].includes(a));
          mutations.push({
            from_genome: from.id,
            to_genome: to.id,
            type: escalated ? 'EMOTION_ESCALATION' : 'EMOTION_SHIFT',
            description: `Emotion profile: ${fromC.alleles.join('-')} → ${toC.alleles.join('-')}`,
            timestamp: to.timestamp,
          });
          break;

        case 'BEHAVIORAL':
          const fromPlatform = fromC.alleles[0];
          const toPlatform = toC.alleles[0];
          if (fromPlatform !== toPlatform) {
            mutations.push({
              from_genome: from.id,
              to_genome: to.id,
              type: 'PLATFORM_DRIFT',
              description: `Platform shift: ${fromPlatform} → ${toPlatform}`,
              timestamp: to.timestamp,
            });
          }
          break;

        case 'LINGUISTIC':
          mutations.push({
            from_genome: from.id,
            to_genome: to.id,
            type: 'LINGUISTIC_MUTATION',
            description: `Linguistic markers: ${fromC.alleles.join('-')} → ${toC.alleles.join('-')}`,
            timestamp: to.timestamp,
          });
          break;
      }
    }

    return mutations;
  }

  // =============================================================
  // PUBLIC API METHODS
  // =============================================================

  /**
   * Process all recent scans and build genome database
   */
  async indexRecentScans(hours: number = 72): Promise<{ indexed: number; families: number }> {
    const scans = await this.supabase.getRecentScans(500);
    const cutoff = new Date(Date.now() - hours * 3600 * 1000);

    let indexed = 0;
    for (const scan of scans) {
      const scanTime = new Date(scan.timestamp || new Date());
      if (scanTime < cutoff) continue;

      // Skip if already indexed
      const existing = Array.from(this.genomes.values()).find(g => g.scan_id === scan.id);
      if (existing) continue;

      this.encodeGenome(scan);
      indexed++;
    }

    // Rebuild phylogenetic tree & families
    const { families } = this.buildPhylogeneticTree(hours);

    this.logger.log(`[GENOME] Indexed ${indexed} new scans, ${families.length} families detected`);
    return { indexed, families: families.length };
  }

  /**
   * Get all threat families
   */
  getFamilies(): ThreatFamily[] {
    return Array.from(this.families.values())
      .sort((a, b) => b.member_count - a.member_count);
  }

  /**
   * Get a specific family by ID with full details
   */
  getFamily(familyId: string): {
    family: ThreatFamily | null;
    members: ThreatGenome[];
    patient_zero: ThreatGenome | null;
  } {
    const family = this.families.get(familyId);
    if (!family) return { family: null, members: [], patient_zero: null };

    const members = family.members
      .map(id => this.genomes.get(id))
      .filter(Boolean) as ThreatGenome[];

    const patientZero = this.genomes.get(family.patient_zero_id) || null;

    return { family, members, patient_zero: patientZero };
  }

  /**
   * Genome database statistics
   */
  getStats(): {
    total_genomes: number;
    total_families: number;
    mutation_count: number;
    avg_family_size: number;
    most_active_family: string | null;
    platform_distribution: Record<string, number>;
    mutation_type_distribution: Record<string, number>;
    dominant_content_markers: Record<string, number>;
  } {
    const families = Array.from(this.families.values());
    const allMutations = families.flatMap(f => f.mutations);

    // Platform distribution
    const platformDist: Record<string, number> = {};
    this.genomes.forEach(g => {
      platformDist[g.channel] = (platformDist[g.channel] || 0) + 1;
    });

    // Mutation type distribution
    const mutTypeDist: Record<string, number> = {};
    allMutations.forEach(m => {
      mutTypeDist[m.type] = (mutTypeDist[m.type] || 0) + 1;
    });

    // Content marker distribution
    const contentDist: Record<string, number> = {};
    this.genomes.forEach(g => {
      const contentChr = g.chromosomes.find(c => c.locus === 'CONTENT');
      contentChr?.alleles.forEach(a => {
        contentDist[a] = (contentDist[a] || 0) + 1;
      });
    });

    const mostActive = families.length > 0
      ? families.sort((a, b) => b.member_count - a.member_count)[0].id
      : null;

    return {
      total_genomes: this.genomes.size,
      total_families: this.families.size,
      mutation_count: allMutations.length,
      avg_family_size: families.length > 0
        ? Math.round(families.reduce((a, f) => a + f.member_count, 0) / families.length * 10) / 10
        : 0,
      most_active_family: mostActive,
      platform_distribution: platformDist,
      mutation_type_distribution: mutTypeDist,
      dominant_content_markers: contentDist,
    };
  }

  /**
   * Encode arbitrary text for demo purposes
   */
  encodeFromText(text: string, channel: string = 'demo'): ThreatGenome {
    return this.encodeGenome({
      id: `demo-${crypto.randomBytes(3).toString('hex')}`,
      message: text,
      text,
      channel,
      risk_score: 0,
      created_at: new Date().toISOString(),
    });
  }

  // =============================================================
  // PRIVATE HELPERS
  // =============================================================

  /**
   * Build a normalized numerical feature vector from chromosomes
   */
  private buildFeatureVector(chromosomes: Chromosome[]): number[] {
    const vector: number[] = [];

    for (const chr of chromosomes) {
      switch (chr.locus) {
        case 'CONTENT':
          // 7 markers: VIO, SCM, PRO, HAT, MIS, MAL, EXT (binary presence)
          for (const marker of Object.keys(this.CATEGORY_MARKERS)) {
            vector.push(chr.alleles.includes(marker) ? 1 : 0);
          }
          break;

        case 'STYLOMETRIC':
          // Normalized continuous values
          vector.push(Math.min(1, (chr.raw_values.entropy || 0) / 6));
          vector.push(Math.min(1, chr.raw_values.ttr || 0));
          vector.push(Math.min(1, (chr.raw_values.avg_word_len || 0) / 12));
          vector.push(Math.min(1, (chr.raw_values.avg_sent_len || 0) / 40));
          break;

        case 'EMOTION':
          // 8 emotion dimensions
          const emotionKeys = ['fear', 'anger', 'joy', 'sadness', 'surprise', 'disgust', 'trust', 'anticipation'];
          for (const key of emotionKeys) {
            vector.push(Math.min(1, chr.raw_values[key] || 0));
          }
          // Plus urgency + manipulation from psych vector
          vector.push(Math.min(1, chr.raw_values.urgency || 0));
          vector.push(Math.min(1, chr.raw_values.manipulation || 0));
          break;

        case 'BEHAVIORAL':
          // Risk score (already 0-1)
          vector.push(chr.raw_values.risk_score || 0);
          // Text length (normalized)
          vector.push(Math.min(1, (chr.raw_values.text_length || 0) / 1000));
          // Word count (normalized)
          vector.push(Math.min(1, (chr.raw_values.word_count || 0) / 200));
          break;

        case 'LINGUISTIC':
          // Caps ratio, punct density, has_urls
          vector.push(Math.min(1, chr.raw_values.caps_ratio || 0));
          vector.push(Math.min(1, chr.raw_values.punct_density || 0));
          vector.push(chr.raw_values.has_urls || 0);
          break;
      }
    }

    return vector;
  }

  /**
   * Shannon entropy calculator for text predictability
   */
  private calculateEntropy(words: string[]): number {
    if (words.length === 0) return 0;

    const freq: Record<string, number> = {};
    words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

    let entropy = 0;
    const total = words.length;
    Object.values(freq).forEach(count => {
      const p = count / total;
      if (p > 0) entropy -= p * Math.log2(p);
    });

    return entropy;
  }

  /**
   * Find the statistical mode (most frequent value)
   */
  private mode(arr: string[]): string | null {
    if (arr.length === 0) return null;
    const freq: Record<string, number> = {};
    arr.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
    return Object.entries(freq).sort(([, a], [, b]) => b - a)[0][0];
  }

  /**
   * Detect platform from channel name heuristics
   */
  private detectPlatform(channel: string): string {
    const lower = channel.toLowerCase();
    if (lower.includes('telegram') || lower.includes('tg_')) return 'TEL';
    if (lower.includes('discord') || lower.includes('dc_')) return 'DIS';
    if (lower.includes('reddit') || lower.includes('r/')) return 'RED';
    if (lower.includes('twitter') || lower.includes('x_') || lower.includes('@')) return 'XTW';
    if (lower.includes('bluesky') || lower.includes('bsky')) return 'BSK';
    return 'UNK';
  }

  // =============================================================
  // PERSISTENCE
  // =============================================================

  private loadDatabase() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const data = fs.readFileSync(this.dbPath, 'utf8');
        const json = JSON.parse(data);

        if (json.genomes && Array.isArray(json.genomes)) {
          json.genomes.forEach((g: ThreatGenome) => this.genomes.set(g.id, g));
        }
        if (json.families && Array.isArray(json.families)) {
          json.families.forEach((f: ThreatFamily) => this.families.set(f.id, f));
        }
      }
    } catch (e) {
      this.logger.error(`Failed to load GenomeDB: ${e.message}`);
    }
  }

  private saveDatabase() {
    try {
      const data = JSON.stringify({
        genomes: Array.from(this.genomes.values()),
        families: Array.from(this.families.values()),
        last_updated: new Date().toISOString(),
      }, null, 2);
      fs.writeFileSync(this.dbPath, data);
    } catch (e) {
      this.logger.error(`Failed to save GenomeDB: ${e.message}`);
    }
  }
}
