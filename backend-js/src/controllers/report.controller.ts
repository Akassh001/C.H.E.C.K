import { Controller, Get, Query } from '@nestjs/common';
import { ReportService } from '../services/report.service';

@Controller('api/report')
export class ReportController {
  constructor(private readonly reportService: ReportService) { }

  /**
   * GET /api/report/sitrep?hours=24
   * Generate a comprehensive Situation Report (SITREP)
   */
  @Get('sitrep')
  async getSitrep(@Query('hours') hours: string) {
    const h = parseInt(hours) || 24;
    return this.reportService.generateSitrep(h);
  }
}
