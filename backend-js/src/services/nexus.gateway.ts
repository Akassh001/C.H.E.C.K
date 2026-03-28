import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { ThreatService } from './threat.service';
import { StylometryService } from './detectors/stylometry.service';
import { ChronosService } from './chronos.service';

/**
 * Neural Nexus Gateway
 * Real-time WebSocket streaming for live forensic analysis
 */
@WebSocketGateway({
  cors: {
    origin: [
      'https://check-neon-omega.vercel.app',
      'http://localhost:5173',
      'http://localhost:3000',
    ],
  },
  namespace: '/nexus',
})
export class NexusGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NexusGateway.name);
  private activeConnections = new Set<string>();

  constructor(
    private threatService: ThreatService,
    private stylometryService: StylometryService,
    private chronosService: ChronosService,
  ) { }

  handleConnection(client: Socket) {
    this.activeConnections.add(client.id);
    this.logger.log(`🔗 Neural Nexus connected: ${client.id} (${this.activeConnections.size} active)`);

    client.emit('nexus:connected', {
      status: 'online',
      message: 'Neural NexusLink Established',
      timestamp: new Date().toISOString(),
    });
  }

  handleDisconnect(client: Socket) {
    this.activeConnections.delete(client.id);
    this.logger.log(`🔌 Neural Nexus disconnected: ${client.id} (${this.activeConnections.size} active)`);
  }

  /**
   * Real-time deep analysis request
   */
  @SubscribeMessage('nexus:analyze')
  async handleDeepAnalysis(client: Socket, payload: { text: string; channel?: string }) {
    try {
      const { text, channel = 'forensics' } = payload;

      // Emit analysis start
      client.emit('nexus:analysis:start', {
        status: 'processing',
        stage: 'initializing',
      });

      // Stage 1: Threat Analysis
      client.emit('nexus:analysis:stage', {
        stage: 'threat_detection',
        status: 'running',
      });

      const threatResult = await this.threatService.analyze(text);

      client.emit('nexus:analysis:stage', {
        stage: 'threat_detection',
        status: 'complete',
        data: threatResult,
      });

      // Stage 2: Stylometric DNA
      client.emit('nexus:analysis:stage', {
        stage: 'dna_extraction',
        status: 'running',
      });

      const stylometricProfile = await this.stylometryService.analyze(text);

      client.emit('nexus:analysis:stage', {
        stage: 'dna_extraction',
        status: 'complete',
        data: stylometricProfile,
      });

      // Stage 3: Narrative Threading
      client.emit('nexus:analysis:stage', {
        stage: 'narrative_mapping',
        status: 'running',
      });

      const narrativeThreads = await this.chronosService.getNarrativeThreads(72);
      const temporalPulse = await this.chronosService.getTemporalPulse();

      client.emit('nexus:analysis:stage', {
        stage: 'narrative_mapping',
        status: 'complete',
        data: {
          threads: narrativeThreads.slice(0, 5), // Top 5
          pulse: temporalPulse,
        },
      });

      // Final: Complete Analysis
      client.emit('nexus:analysis:complete', {
        threat: threatResult,
        stylometry: stylometricProfile,
        narrative: {
          threads: narrativeThreads.slice(0, 5),
          pulse: temporalPulse,
        },
        timestamp: new Date().toISOString(),
      });

    } catch (error) {
      this.logger.error(`Analysis error: ${error.message}`);
      client.emit('nexus:analysis:error', {
        error: error.message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Request narrative predictions
   */
  @SubscribeMessage('nexus:predict')
  async handlePrediction(client: Socket, payload: { threadId: string }) {
    try {
      const hotspots = await this.chronosService.predictHotspots(payload.threadId);

      client.emit('nexus:prediction:complete', {
        threadId: payload.threadId,
        predictions: hotspots,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error(`Prediction error: ${error.message}`);
      client.emit('nexus:prediction:error', {
        error: error.message,
      });
    }
  }

  /**
   * Broadcast system-wide alert
   */
  broadcastAlert(type: string, data: any) {
    this.server.emit('nexus:alert', {
      type,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Stream live metrics to all connected clients
   */
  async broadcastMetrics() {
    const pulse = await this.chronosService.getTemporalPulse();

    this.server.emit('nexus:metrics', {
      pulse,
      activeConnections: this.activeConnections.size,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Broadcast Nemesis hunt events to all connected clients
   * Used by NemesisService for real-time hunt streaming
   */
  broadcastNemesisEvent(event: string, data: any) {
    this.server.emit(event, {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }
}
