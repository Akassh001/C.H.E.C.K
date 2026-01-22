import { Controller, Get } from '@nestjs/common';
import { GraphService } from '../services/graph.service';

@Controller('api/graph')
export class GraphController {
  constructor(private readonly graphService: GraphService) { }

  @Get()
  async getGraph() {
    return this.graphService.buildGraph();
  }
}
