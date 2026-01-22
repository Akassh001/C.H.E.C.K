import { Controller, Get, Query, Post, Body, Delete, Param } from '@nestjs/common';
import { ThreatService } from './services/threat.service';
import { ScanService } from './services/scan.service';
import { SupabaseService } from './services/supabase.service';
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

@Controller()
export class AppController {
  constructor(
    private readonly threatService: ThreatService,
    private readonly scanService: ScanService,
    private readonly supabase: SupabaseService,
    private readonly workerService: WorkerService,
    private readonly classifierService: ClassifierService,
    private readonly emotionService: EmotionService,
    private readonly entityService: EntityService,
    private readonly configService: ConfigService,
    private readonly imageAnalysisService: ImageAnalysisService,
    private readonly audioAnalysisService: AudioAnalysisService,
    private readonly videoAnalysisService: VideoAnalysisService,
    private readonly scraperService: ScraperService,
  ) { }

  // ==================== ROOT & HEALTH ====================

  @Get()
  getHello(): string {
    return 'C.H.E.C.K. Backend API 🛡️ | Powered by Supabase | Endpoints: /api/health, /api/scan, /api/stats, /api/recent';
  }

  @Get('/api/health')
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '3.0.0-supabase',
      database: 'supabase'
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
    return this.supabase.getStats();
  }

  @Get('/api/recent')
  async getRecent() {
    return this.supabase.getRecentScans();
  }

  @Get('/api/analytics/timeline')
  async getTimeline(@Query('hours') hours: string) {
    return this.supabase.getTimeline(parseInt(hours) || 24);
  }

  @Get('/api/alerts')
  async getAlerts(@Query('limit') limit: string) {
    return this.supabase.getAlerts(parseInt(limit) || 10);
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
    return this.supabase.getSourceBreakdown();
  }

  @Get('/api/analytics/entity-network')
  async getEntityNetwork() {
    return this.supabase.getEntityNetwork();
  }

  @Get('/api/darkweb')
  async getDarkWebThreats() {
    return this.scraperService.getThreats();
  }

  // ==================== ADMIN ENDPOINTS ====================

  @Post('/api/db/purge')
  async purgeDb() {
    return this.supabase.purgeAll();
  }

  @Post('/api/db/backup')
  async backupDb() {
    return {
      status: 'info',
      message: 'Supabase handles backups automatically. Check your Supabase dashboard.'
    };
  }

  @Post('/api/feedback')
  async submitFeedback(@Body() body: { id: string; correct: boolean; correction: string }) {
    return this.supabase.submitFeedback(body.id, body.correct, body.correction);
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
  getGeoData() {
    return [
      { source: [-77.0369, 38.9072], target: [37.6173, 55.7558], ip: '185.212.47.102', threat: 'DDoS' },
      { source: [-77.0369, 38.9072], target: [116.4074, 39.9042], ip: '42.120.158.67', threat: 'Brute Force' },
      { source: [-77.0369, 38.9072], target: [2.3522, 48.8566], ip: '91.134.248.192', threat: 'SQL Injection' },
      { source: [-77.0369, 38.9072], target: [-43.1729, -22.9068], ip: '177.54.138.12', threat: 'Phishing' },
      { source: [-77.0369, 38.9072], target: [139.6917, 35.6895], ip: '210.140.73.183', threat: 'Malware' },
    ];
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
