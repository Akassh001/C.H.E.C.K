import { Injectable } from '@nestjs/common';
import { PostgresService } from './postgres.service';

@Injectable()
export class ChannelsService {
  constructor(private db: PostgresService) { }

  async findAll() {
    return this.db.getChannels();
  }

  async create(name: string) {
    // Ensure @ prefix if not URL
    let cleanName = name.trim();
    if (!cleanName.startsWith('@') && !cleanName.startsWith('http')) {
      cleanName = `@${cleanName}`;
    }

    return this.db.addChannel(cleanName, 'telegram');
  }

  async remove(id: string) {
    return this.db.deleteChannel(id);
  }
}
