import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';

@Injectable()
export class ChannelsService {
  constructor(private supabase: SupabaseService) { }

  async findAll() {
    return this.supabase.getChannels();
  }

  async create(name: string) {
    // Ensure @ prefix if not URL
    let cleanName = name.trim();
    if (!cleanName.startsWith('@') && !cleanName.startsWith('http')) {
      cleanName = `@${cleanName}`;
    }

    return this.supabase.addChannel(cleanName, 'telegram');
  }

  async remove(id: string) {
    return this.supabase.deleteChannel(id);
  }
}
