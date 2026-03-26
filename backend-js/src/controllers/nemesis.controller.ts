import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { NemesisService, PlaybookType } from '../services/nemesis.service';

/**
 * Nemesis Controller
 * REST API for the autonomous threat hunting agent
 */
@Controller('api/nemesis')
export class NemesisController {
  constructor(private readonly nemesisService: NemesisService) { }

  /**
   * POST /api/nemesis/hunt
   * Start a new autonomous hunt
   */
  @Post('hunt')
  async startHunt(
    @Body() body: {
      seed: string;
      playbook?: PlaybookType;
      maxDepth?: number;
      riskThreshold?: number;
      maxHopsPerLevel?: number;
    },
  ) {
    if (!body.seed) {
      return { error: 'Missing required field: seed (URL, keyword, or entity)' };
    }

    return this.nemesisService.startHunt(
      body.seed,
      body.playbook || 'OSINT_SWEEP',
      {
        max_depth: body.maxDepth,
        risk_threshold: body.riskThreshold,
        max_hops_per_level: body.maxHopsPerLevel,
      },
    );
  }

  /**
   * GET /api/nemesis/hunts
   * List all hunts (active + completed)
   */
  @Get('hunts')
  getHunts() {
    return this.nemesisService.getHunts();
  }

  /**
   * GET /api/nemesis/hunt/:id
   * Get full hunt details with investigation tree
   */
  @Get('hunt/:id')
  getHunt(@Param('id') id: string) {
    const hunt = this.nemesisService.getHunt(id);
    if (!hunt) {
      return { error: 'Hunt not found' };
    }
    return hunt;
  }

  /**
   * POST /api/nemesis/hunt/:id/abort
   * Abort an active hunt
   */
  @Post('hunt/:id/abort')
  abortHunt(@Param('id') id: string) {
    return this.nemesisService.abortHunt(id);
  }

  /**
   * GET /api/nemesis/playbooks
   * List available hunt playbooks
   */
  @Get('playbooks')
  getPlaybooks() {
    return [
      {
        id: 'OSINT_SWEEP',
        name: 'OSINT Sweep',
        description: 'Broad open-source intelligence sweep. Follows all high-risk leads.',
        default_depth: 3,
        icon: '🔍',
      },
      {
        id: 'DISINFO_TRACE',
        name: 'Disinfo Trace',
        description: 'Traces disinformation campaigns. Focuses on narrative patterns and source tracing.',
        default_depth: 3,
        icon: '📡',
      },
      {
        id: 'THREAT_ACTOR_PROFILE',
        name: 'Threat Actor Profile',
        description: 'Deep-dive into a specific threat actor. Follows entity connections aggressively.',
        default_depth: 2,
        icon: '🎯',
      },
    ];
  }
}
