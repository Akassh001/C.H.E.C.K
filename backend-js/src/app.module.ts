import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { ChannelsController } from './controllers/channels.controller';
import { OnnxService } from './services/onnx.service';
import { ThreatService } from './services/threat.service';
import { ScanService } from './services/scan.service';
import { ChannelsService } from './services/channels.service';
import { ClassifierService } from './services/detectors/classifier.service';
import { EmotionService } from './services/detectors/emotion.service';
import { EntityService } from './services/detectors/entity.service';
import { ProsecutorService } from './services/detectors/prosecutor.service';
import { JudgeService } from './services/detectors/judge.service';
import { ProfilerService } from './services/detectors/profiler.service';
import { ConfigService as AppConfigService } from './services/config.service';
import { GraphService } from './services/graph.service';
import { GraphController } from './controllers/graph.controller';
import { SupabaseService } from './services/supabase.service';
import { WorkerService } from './services/worker.service';
import { ImageAnalysisService } from './services/image-analysis.service';
import { AudioAnalysisService } from './services/audio-analysis.service';
import { VideoAnalysisService } from './services/video-analysis.service';
import { OracleModule } from './oracle/oracle.module';
import { HazardModule } from './hazard/hazard.module';
import { ScraperService } from './services/scraper.service';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from parent directory
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

@Module({
  imports: [OracleModule],
  controllers: [AppController, ChannelsController, GraphController],
  providers: [
    // Supabase - Primary Database
    SupabaseService,

    // Core Services
    OnnxService,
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

    // Media Analysis Services
    ImageAnalysisService,
    AudioAnalysisService,
    VideoAnalysisService,

    // Config
    AppConfigService,
    GraphService,
    WorkerService,
    ScraperService,
    HazardModule,
  ],
})
export class AppModule { }
