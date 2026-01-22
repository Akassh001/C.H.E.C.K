import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { ChannelsService } from '../services/channels.service';

@Controller('channels')
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) { }

  @Get()
  findAll() {
    return this.channelsService.findAll();
  }

  @Post()
  create(@Body() body: { name: string }) {
    return this.channelsService.create(body.name);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.channelsService.remove(id);
  }
}
