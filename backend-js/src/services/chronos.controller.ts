import { Controller, Get, Query } from '@nestjs/common';
import { ChronosService } from './chronos.service';

@Controller('chronos')
export class ChronosController {
  constructor(private chronosService: ChronosService) { }

  @Get('threads')
  async getThreads(@Query('hours') hours?: number) {
    return this.chronosService.getNarrativeThreads(hours || 72);
  }

  @Get('predictions')
  async getPredictions(@Query('threadId') threadId: string) {
    return this.chronosService.predictHotspots(threadId);
  }

  @Get('pulse')
  async getPulse() {
    return this.chronosService.getTemporalPulse();
  }
}
