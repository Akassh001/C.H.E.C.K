import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { ChannelsController } from './controllers/channels.controller';
import { OnnxModule } from './services/onnx.module';
import { ThreatService } from './services/threat.service';
import { ScanService } from './services/scan.service';
import { ChannelsService } from './services/channels.service';
import { ClassifierService } from './services/detectors/classifier.service';
import { EmotionService } from './services/detectors/emotion.service';
import { EntityService } from './services/detectors/entity.service';
import { ProsecutorService } from './services/detectors/prosecutor.service';
import { JudgeService } from './services/detectors/judge.service';
import { ProfilerService } from './services/detectors/profiler.service';
import { LLMDetectorService } from './services/detectors/llm-detector.service';
import { MisinfoDetectorService } from './services/detectors/misinfo-detector.service';
import { StylometryService } from './services/detectors/stylometry.service';
import { ConfigService as AppConfigService } from './services/config.service';
import { GraphService } from './services/graph.service';
import { GraphController } from './controllers/graph.controller';
import { PostgresModule } from './services/postgres.module';
import { AuthModule } from './auth/auth.module';
import { WorkerService } from './services/worker.service';
import { ImageAnalysisService } from './services/image-analysis.service';
import { AudioAnalysisService } from './services/audio-analysis.service';
import { VideoAnalysisService } from './services/video-analysis.service';
import { NetworkAnalyticsService } from './services/network-analytics.service';
import { GeoThreatService } from './services/geo-threat.service';
import { OracleModule } from './oracle/oracle.module';
import { HazardModule } from './hazard/hazard.module';
import { ScraperService } from './services/scraper.service';
// Chronos Imports
import { ChronosService } from './services/chronos.service';
import { ChronosController } from './services/chronos.controller';
import { ShadowIdService } from './services/shadow-id.service';
import { ReportService } from './services/report.service';
import { ReportController } from './controllers/report.controller';
import { GenomeService } from './services/genome.service';
import { GenomeController } from './controllers/genome.controller';
import { NemesisService } from './services/nemesis.service';
import { NemesisController } from './controllers/nemesis.controller';

import { NexusGateway } from './services/nexus.gateway';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from backend-js directory
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

@Module({
  imports: [OracleModule, HazardModule, OnnxModule, PostgresModule, AuthModule],
  controllers: [
    AppController,
    ChannelsController,
    GraphController,
    ChronosController,
    ReportController,
    GenomeController,
    NemesisController,
  ],
  providers: [
    // Core Services
    ThreatService,
    ScanService,
    ChannelsService,

    // Detector Services
    ClassifierService,
    EmotionService,
    EntityService,
    ProsecutorService,
    JudgeService,
    ProfilerService,
    LLMDetectorService,
    MisinfoDetectorService,
    StylometryService,

    // Media Analysis Services
    ImageAnalysisService,
    AudioAnalysisService,
    VideoAnalysisService,

    // Advanced Features
    NexusGateway,
    ChronosService,
    ShadowIdService,
    NetworkAnalyticsService,
    GeoThreatService,
    ReportService,
    GenomeService,

    // Config
    AppConfigService,
    GraphService,
    WorkerService,
    ScraperService,
    NemesisService,
  ],
})
export class AppModule { }
