import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { GenomeService } from '../services/genome.service';

@Controller('api/genome')
export class GenomeController {
  constructor(private readonly genomeService: GenomeService) { }

  /**
   * GET /api/genome/tree?hours=72
   * Build and return the full phylogenetic tree
   */
  @Get('tree')
  async getPhylogeneticTree(@Query('hours') hours: string) {
    // First, index any new scans
    const h = parseInt(hours) || 72;
    await this.genomeService.indexRecentScans(h);
    return this.genomeService.buildPhylogeneticTree(h);
  }

  /**
   * GET /api/genome/families
   * List all detected threat families
   */
  @Get('families')
  async getFamilies() {
    return this.genomeService.getFamilies();
  }

  /**
   * GET /api/genome/family/:id
   * Get full details for a specific threat family
   */
  @Get('family/:id')
  async getFamily(@Param('id') id: string) {
    return this.genomeService.getFamily(id);
  }

  /**
   * GET /api/genome/stats
   * Genome database statistics
   */
  @Get('stats')
  async getStats() {
    return this.genomeService.getStats();
  }

  /**
   * POST /api/genome/encode
   * Encode arbitrary text into a Threat Genome (for demo)
   */
  @Post('encode')
  async encodeText(@Body() body: { text: string; channel?: string }) {
    return this.genomeService.encodeFromText(body.text, body.channel || 'demo');
  }

  /**
   * POST /api/genome/index
   * Trigger indexing of recent scans into genome database
   */
  @Post('index')
  async indexScans(@Body() body: { hours?: number }) {
    return this.genomeService.indexRecentScans(body?.hours || 72);
  }
}
