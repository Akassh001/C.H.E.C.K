import { Controller, Get, Query, Post, Body, Delete, Param } from '@nestjs/common';
import { ThreatService } from './services/threat.service';
import { ScanService } from './services/scan.service';
import { PostgresService } from './services/postgres.service';
import { WorkerService } from './services/worker.service';
import { ClassifierService } from './services/detectors/classifier.service';
import { EmotionService } from './services/detectors/emotion.service';
import { EntityService } from './services/detectors/entity.service';
import { ConfigService } from './services/config.service';
import { ProsecutorService } from './services/detectors/prosecutor.service';
import { ProfilerService } from './services/detectors/profiler.service';
import { ImageAnalysisService } from './services/image-analysis.service';
import { AudioAnalysisService } from './services/audio-analysis.service';
import { VideoAnalysisService } from './services/video-analysis.service';
import { ScraperService } from './services/scraper.service';
import { NetworkAnalyticsService } from './services/network-analytics.service';
import { GeoThreatService } from './services/geo-threat.service';

@Controller()
export class AppController {
  constructor(
    private readonly threatService: ThreatService,
    private readonly scanService: ScanService,
    private readonly db: PostgresService,
    private readonly workerService: WorkerService,
    private readonly classifierService: ClassifierService,
    private readonly emotionService: EmotionService,
    private readonly entityService: EntityService,
    private readonly configService: ConfigService,
    private readonly imageAnalysisService: ImageAnalysisService,
    private readonly audioAnalysisService: AudioAnalysisService,
    private readonly videoAnalysisService: VideoAnalysisService,
    private readonly scraperService: ScraperService,
    private readonly networkAnalytics: NetworkAnalyticsService,
    private readonly profilerService: ProfilerService,
    private readonly geoThreatService: GeoThreatService,
  ) { }

  // ==================== ROOT & HEALTH ====================

  @Get()
  getHello(): string {
    return 'C.H.E.C.K. Backend API 🛡️ | Powered by PostgreSQL | Endpoints: /api/health, /api/scan, /api/stats, /api/recent';
  }

  @Get('/api/health')
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '3.0.0-postgres',
      database: 'postgres'
    };
  }

  // ==================== CONFIG ENDPOINTS ====================

  @Get('/api/config')
  async getConfig() {
    return this.configService.getConfig();
  }

  @Post('/api/config')
  async updateConfig(@Body() body: any) {
    return this.configService.updateConfig(body);
  }

  // ==================== ANALYSIS ENDPOINTS ====================

  @Get('/api/analyze')
  async analyze(@Query('text') text: string) {
    if (!text) return { error: 'Provide ?text=... param' };
    const result = await this.threatService.analyze(text);
    await this.scanService.saveScan('web-manual', text, result);
    return result;
  }

  @Post('/api/scan')
  async scan(@Body() body: { text: string; channel?: string; deep_scan?: boolean }) {
    if (!body.text) return { error: 'No text provided' };

    console.log('📥 Scan Request:', body.text.substring(0, 50) + '...');

    const result = await this.threatService.analyze(body.text);
    const savedScan = await this.scanService.saveScan(body.channel || 'web-manual', body.text, result);

    console.log('📤 Scan Result:', result.verdict, '| Risk:', result.risk_score);

    return { ...result, legal: savedScan.legal };
  }

  // ==================== DASHBOARD ENDPOINTS ====================

  @Get('/api/stats')
  async getStats() {
    return this.db.getStats();
  }

  @Get('/api/recent')
  async getRecent() {
    return this.db.getRecentScans();
  }

  @Get('/api/analytics/timeline')
  async getTimeline(@Query('hours') hours: string) {
    return this.db.getTimeline(parseInt(hours) || 24);
  }

  @Get('/api/alerts')
  async getAlerts(@Query('limit') limit: string) {
    return this.db.getAlerts(parseInt(limit) || 10);
  }

  @Get('/api/recent/filtered')
  async getFilteredRecent(
    @Query('risk') risk: string,
    @Query('channel') channel: string,
    @Query('hours') hours: string,
    @Query('limit') limit: string,
  ) {
    return this.scanService.getFilteredRecent({
      risk: risk || 'all',
      channel: channel || 'all',
      hours: parseInt(hours) || 24,
      limit: parseInt(limit) || 50,
    });
  }

  @Get('/api/analytics/topology')
  async getTopology() {
    return this.scanService.getTopology();
  }

  @Get('/api/analytics/prediction')
  async getPrediction() {
    return this.scanService.getThreatPrediction();
  }

  @Get('/api/analytics/source-breakdown')
  async getSourceBreakdown() {
    return this.db.getSourceBreakdown();
  }

  @Get('/api/analytics/entity-network')
  async getEntityNetwork(
    @Query('minRisk') minRisk: string,
    @Query('limit') limit: string,
    @Query('includeAnalytics') includeAnalytics: string,
  ) {
    const networkData = await this.db.getEntityNetwork({
      minRisk: minRisk ? parseFloat(minRisk) : 0.5,
      limit: limit ? parseInt(limit) : 100,
      includeMetrics: includeAnalytics !== 'false'
    });

    // If analytics requested, compute advanced metrics
    if (includeAnalytics !== 'false' && networkData.nodes.length > 0) {
      try {
        // Calculate centrality metrics
        const degrees = this.networkAnalytics.calculateDegreeCentrality(networkData.nodes, networkData.links);
        const pageRanks = this.networkAnalytics.calculatePageRank(networkData.nodes, networkData.links);
        const communities = this.networkAnalytics.detectCommunities(networkData.nodes, networkData.links);

        // Betweenness is expensive, only calculate for smaller networks
        let betweenness: Map<string, number> | null = null;
        if (networkData.nodes.length < 50) {
          betweenness = this.networkAnalytics.calculateBetweennessCentrality(networkData.nodes, networkData.links);
        }

        // Add metrics to nodes
        networkData.nodes = networkData.nodes.map(node => ({
          ...node,
          metrics: {
            degree: degrees.get(node.id) || 0,
            pageRank: pageRanks.get(node.id) || 0,
            betweenness: betweenness?.get(node.id) || 0,
            community: communities.get(node.id) || 0,
            clustering: 0 // Placeholder
          }
        }));

        // Get community information
        const communityInfo = this.networkAnalytics.getCommunityInfo(
          networkData.nodes,
          networkData.links,
          communities
        );

        // Calculate network statistics
        const networkStats = this.networkAnalytics.calculateNetworkStats(
          networkData.nodes,
          networkData.links
        );

        return {
          ...networkData,
          communities: communityInfo,
          networkStats
        };
      } catch (error) {
        console.error('Error calculating network analytics:', error);
        // Return basic data if analytics fail
        return networkData;
      }
    }

    return networkData;
  }

  @Get('/api/analytics/entity-search')
  async searchEntity(@Query('query') query: string) {
    if (!query) return { error: 'Query parameter required' };

    const networkData = await this.db.getEntityNetwork({ limit: 200 });

    // Filter nodes matching query
    const matchingNodes = networkData.nodes.filter(node =>
      node.id.toLowerCase().includes(query.toLowerCase())
    );

    // Get related nodes and links
    const relatedNodeIds = new Set<string>();
    matchingNodes.forEach(node => relatedNodeIds.add(node.id));

    const relatedLinks = networkData.links.filter(link => {
      const sourceId = typeof link.source === 'string' ? link.source : link.source.id;
      const targetId = typeof link.target === 'string' ? link.target : link.target.id;

      if (relatedNodeIds.has(sourceId) || relatedNodeIds.has(targetId)) {
        relatedNodeIds.add(sourceId);
        relatedNodeIds.add(targetId);
        return true;
      }
      return false;
    });

    const relatedNodes = networkData.nodes.filter(node => relatedNodeIds.has(node.id));

    return {
      query,
      matches: matchingNodes.length,
      nodes: relatedNodes,
      links: relatedLinks
    };
  }

  @Get('/api/analytics/entity-details/:id')
  async getEntityDetails(@Param('id') id: string) {
    const networkData = await this.db.getEntityNetwork({ limit: 200 });

    const node = networkData.nodes.find(n => n.id === id);
    if (!node) {
      return { error: 'Entity not found' };
    }

    // Find all connected nodes
    const connections = networkData.links.filter(link => {
      const sourceId = typeof link.source === 'string' ? link.source : link.source.id;
      const targetId = typeof link.target === 'string' ? link.target : link.target.id;
      return sourceId === id || targetId === id;
    });

    const connectedNodeIds = new Set<string>();
    connections.forEach(link => {
      const sourceId = typeof link.source === 'string' ? link.source : link.source.id;
      const targetId = typeof link.target === 'string' ? link.target : link.target.id;

      if (sourceId !== id) connectedNodeIds.add(sourceId);
      if (targetId !== id) connectedNodeIds.add(targetId);
    });

    const connectedNodes = networkData.nodes.filter(n => connectedNodeIds.has(n.id));

    return {
      entity: node,
      connections: {
        count: connectedNodes.length,
        nodes: connectedNodes.slice(0, 20), // Limit to top 20
        strongestLinks: connections
          .sort((a, b) => (b.weight || 1) - (a.weight || 1))
          .slice(0, 10)
      }
    };
  }

  @Get('/api/analytics/entity-path')
  async findEntityPath(@Query('from') from: string, @Query('to') to: string) {
    if (!from || !to) {
      return { error: 'Both "from" and "to" parameters required' };
    }

    const networkData = await this.db.getEntityNetwork({ limit: 200 });

    const path = this.networkAnalytics.findShortestPath(
      from,
      to,
      networkData.nodes,
      networkData.links
    );

    if (path.length === 0) {
      return {
        from,
        to,
        found: false,
        message: 'No path found between entities'
      };
    }

    // Get the nodes and links in the path
    const pathNodes = networkData.nodes.filter(n => path.includes(n.id));
    const pathLinks = networkData.links.filter(link => {
      const sourceId = typeof link.source === 'string' ? link.source : link.source.id;
      const targetId = typeof link.target === 'string' ? link.target : link.target.id;

      const sourceIdx = path.indexOf(sourceId);
      const targetIdx = path.indexOf(targetId);

      return sourceIdx !== -1 && targetIdx !== -1 && Math.abs(sourceIdx - targetIdx) === 1;
    });

    return {
      from,
      to,
      found: true,
      distance: path.length - 1,
      path,
      nodes: pathNodes,
      links: pathLinks
    };
  }

  @Get('/api/analytics/network-communities')
  async getNetworkCommunities() {
    const networkData = await this.db.getEntityNetwork({ limit: 200 });

    if (networkData.nodes.length === 0) {
      return { communities: [], message: 'No network data available' };
    }

    const communities = this.networkAnalytics.detectCommunities(
      networkData.nodes,
      networkData.links
    );

    const communityInfo = this.networkAnalytics.getCommunityInfo(
      networkData.nodes,
      networkData.links,
      communities
    );

    return {
      totalCommunities: communityInfo.length,
      communities: communityInfo
    };
  }

  @Get('/api/darkweb')
  async getDarkWebThreats() {
    return this.scraperService.getThreats();
  }

  // ==================== ADMIN ENDPOINTS ====================

  @Post('/api/db/purge')
  async purgeDb() {
    return this.db.purgeAll();
  }

  @Post('/api/db/backup')
  async backupDb() {
    return {
      status: 'info',
      message: 'Local PostgreSQL has no automatic managed backups. Run `pg_dump check_db > backup.sql` to create one.'
    };
  }

  @Post('/api/feedback')
  async submitFeedback(@Body() body: { id: string; correct: boolean; correction: string }) {
    return this.db.submitFeedback(body.id, body.correct, body.correction);
  }

  // ==================== PROFILER / INTERROGATION ====================

  @Post('/api/profiler/interrogate')
  async interrogate(@Body() body: {
    persona: string;
    riskScore: number;
    history: { sender: 'agent' | 'suspect'; text: string }[];
    message: string;
  }) {
    const reply = await this.profilerService.interrogate(
      body.persona,
      body.riskScore,
      body.history || [],
      body.message,
    );
    return { reply };
  }

  // ==================== CHANNELS ENDPOINTS ====================

  @Get('/api/channels')
  async getChannels() {
    return this.configService.getConfig().channels || [];
  }

  @Post('/api/channels')
  async addChannel(@Body() body: { name: string }) {
    return this.configService.addChannel(body.name);
  }

  @Delete('/api/channels/:id')
  async deleteChannel(@Param('id') id: string) {
    return this.configService.removeChannel(id);
  }

  // ==================== GEO/MAP ENDPOINTS ====================

  @Get('/api/geo')
  async getGeoData() {
    // Real IPs extracted from real scanned message content, geolocated live.
    // Returns [] when no scan has ever contained a public IP — no fabricated
    // markers are ever produced.
    return this.geoThreatService.getGeoThreats();
  }

  // ==================== DETECTOR ENDPOINTS ====================

  @Post('/api/detect/emotions')
  detectEmotions(@Body() body: { text: string }) {
    if (!body.text) return { error: 'No text provided' };
    return this.emotionService.detect(body.text);
  }

  @Post('/api/detect/entities')
  extractEntities(@Body() body: { text: string }) {
    if (!body.text) return { error: 'No text provided' };
    const entities = this.entityService.extract(body.text);
    return {
      ...entities,
      ips: this.entityService.extractIPs(body.text),
      urls: this.entityService.extractURLs(body.text),
      emails: this.entityService.extractEmails(body.text)
    };
  }

  @Post('/api/detect/classify')
  classifyThreat(@Body() body: { text: string; risk_score?: number }) {
    if (!body.text) return { error: 'No text provided' };
    const category = this.classifierService.categorize(body.text, body.risk_score || 0.5);
    const topics = this.classifierService.getRelatedTopics(body.text);
    return { category, topics };
  }

  // ==================== WORKER CONTROL ENDPOINTS ====================

  // Legacy endpoint - returns telegram worker status for backward compatibility
  @Get('/api/worker/status')
  getWorkerStatus() {
    return this.workerService.getStatus();
  }

  // Get status of all workers
  @Get('/api/workers/status')
  getAllWorkersStatus() {
    return this.workerService.getAllStatuses();
  }

  // Get status of specific worker
  @Get('/api/workers/:type/status')
  getSpecificWorkerStatus(@Param('type') type: 'telegram' | 'x') {
    return this.workerService.getWorkerStatus(type);
  }

  // Legacy endpoint - starts telegram worker
  @Post('/api/worker/start')
  async startWorker() {
    return this.workerService.start();
  }

  // Start specific worker
  @Post('/api/workers/:type/start')
  async startSpecificWorker(@Param('type') type: 'telegram' | 'x') {
    return this.workerService.startWorker(type);
  }

  // Legacy endpoint - stops telegram worker
  @Post('/api/worker/stop')
  async stopWorker() {
    return this.workerService.stop();
  }

  // Stop specific worker
  @Post('/api/workers/:type/stop')
  async stopSpecificWorker(@Param('type') type: 'telegram' | 'x') {
    return this.workerService.stopWorker(type);
  }

  @Post('/api/worker/input')
  async sendWorkerInput(@Body() body: { type: string; input: string }) {
    const type = body.type || 'telegram';
    return this.workerService.sendInput(type as any, body.input);
  }

  // ==================== MEDIA ANALYSIS ENDPOINTS ====================
  // Note: These endpoints accept base64 encoded files in the request body
  // Frontend should convert files to base64 before sending

  @Post('/api/scan/image')
  async scanImage(@Body() body: { data: string; filename: string }) {
    if (!body.data) return { error: 'No image data provided' };

    try {
      // Remove base64 prefix if present (e.g., "data:image/png;base64,")
      const base64Data = body.data.replace(/^data:image\/\w+;base64,/, '');
      const imageBuffer = Buffer.from(base64Data, 'base64');

      console.log('🖼️ Image scan request:', body.filename, `(${(imageBuffer.length / 1024).toFixed(2)} KB)`);

      const result = await this.imageAnalysisService.analyzeImage(imageBuffer);
      return result;
    } catch (error) {
      console.error('Image scan error:', error);
      return { error: error.message };
    }
  }

  @Post('/api/scan/audio')
  async scanAudio(@Body() body: { data: string; filename: string }) {
    if (!body.data) return { error: 'No audio data provided' };

    try {
      const base64Data = body.data.replace(/^data:audio\/\w+;base64,/, '');
      const audioBuffer = Buffer.from(base64Data, 'base64');

      console.log('🎤 Audio scan request:', body.filename, `(${(audioBuffer.length / 1024).toFixed(2)} KB)`);

      const result = await this.audioAnalysisService.analyzeAudio(audioBuffer, body.filename);
      return result;
    } catch (error) {
      console.error('Audio scan error:', error);
      return { error: error.message };
    }
  }

  @Post('/api/scan/video')
  async scanVideo(@Body() body: { data: string; filename: string }) {
    if (!body.data) return { error: 'No video data provided' };

    try {
      const base64Data = body.data.replace(/^data:video\/\w+;base64,/, '');
      const videoBuffer = Buffer.from(base64Data, 'base64');

      console.log('🎬 Video scan request:', body.filename, `(${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB)`);

      const result = await this.videoAnalysisService.analyzeVideo(videoBuffer, body.filename);
      return result;
    } catch (error) {
      console.error('Video scan error:', error);
      return { error: error.message };
    }
  }
}
