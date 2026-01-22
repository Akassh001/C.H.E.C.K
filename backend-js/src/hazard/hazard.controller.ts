
import { Controller, Post, Body, Get } from '@nestjs/common';
import { HazardService, HazardResult } from './hazard.service';

@Controller('hazard')
export class HazardController {
  constructor(private readonly hazardService: HazardService) { }

  @Post('assess')
  async assess(@Body('text') text: string) {
    // 1. Get Instant Result (0ms)
    const instant = this.hazardService.assessInstant(text);

    // 2. Trigger Deep Scan (Async) - purely for returning a "Promise" of better data?
    // In a real optimized setup, we'd return 'instant' now and push 'deep' via socket.
    // For this implementation, we will wait for Deep Scan if it's fast enough, 
    // OR just return Deep Scan directly since we want the "Jaw Dropping" accuracy to be visible.
    // The "Instant" part is on the frontend (optimistic UI) or we can have an endpoint /assess/fast.

    // Let's return the Deep Scan result to ensure maximum "Showcase" value, 
    // assuming the user accepts < 1s latency for the full "War Room" effect.
    // If text is short, it's very fast.

    const deep = await this.hazardService.assessDeep(text);
    return deep;
  }

  @Post('assess-stream')
  assessStream(@Body('text') text: string) {
    // Just returns the instant one for low-latency clients
    return this.hazardService.assessInstant(text);
  }
}
