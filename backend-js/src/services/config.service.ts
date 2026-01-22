import { Injectable, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface SystemConfig {
  model: string;
  sensitivity: number;
  confidence: number;
  auto_ban: boolean;
  deep_scan: boolean;
  api_openai: string;
  api_telegram: string;
  blacklist: Array<{ "IP Address": string; "Reason": string; "Date Added": string }>;
  channels: string[];
  deception_nodes: Array<{ lat: number; lon: number; City: string; Type: string; Status: string }>;
  active_agents?: {
    prosecutor: boolean;
    judge: boolean;
    profiler: boolean;
    sentinel: boolean;
  };
}

@Injectable()
export class ConfigService implements OnModuleInit {
  private configPath = path.resolve(process.cwd(), '../system_config.json');
  private config: SystemConfig;

  onModuleInit() {
    this.loadConfig();
  }

  private loadConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const raw = fs.readFileSync(this.configPath, 'utf-8');
        this.config = JSON.parse(raw);
        // console.log('✅ Loaded system_config.json');

        // Ensure active_agents exists (migration)
        if (!this.config.active_agents) {
          this.config.active_agents = {
            prosecutor: true,
            judge: true,
            profiler: true,
            sentinel: false
          };
        }
      } else {
        console.warn('⚠️ system_config.json not found, using default');
        this.config = this.getDefaultConfig();
        this.saveConfig();
      }
    } catch (e) {
      console.error('❌ Failed to load config:', e);
      this.config = this.getDefaultConfig();
    }
  }

  private getDefaultConfig(): SystemConfig {
    return {
      model: "NEXUS-9 (Quantized)",
      sensitivity: 0.8,
      confidence: 0.85,
      auto_ban: true,
      deep_scan: false,
      api_openai: "",
      api_telegram: "",
      blacklist: [],
      channels: ["@worldnews"],
      deception_nodes: [],
      active_agents: { prosecutor: true, judge: true, profiler: true, sentinel: false }
    };
  }

  getConfig(): SystemConfig {
    // Reload on read to ensure external edits are picked up
    this.loadConfig();
    return this.config;
  }

  updateConfig(newConfig: Partial<SystemConfig>): SystemConfig {
    this.config = { ...this.config, ...newConfig };
    this.saveConfig();
    console.log('⚙️ SYSTEM CONFIG UPDATED:', newConfig);
    return this.config;
  }

  updateAgent(agent: string, active: boolean) {
    if (!this.config.active_agents) this.config.active_agents = { prosecutor: true, judge: true, profiler: true, sentinel: false };
    this.config.active_agents[agent] = active;
    this.saveConfig();
    return this.config;
  }

  addChannel(channel: string) {
    if (!this.config.channels.includes(channel)) {
      this.config.channels.push(channel);
      this.saveConfig();
    }
    return this.config.channels;
  }

  removeChannel(channel: string) {
    this.config.channels = this.config.channels.filter(c => c !== channel);
    this.saveConfig();
    return this.config.channels;
  }

  private saveConfig() {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 4));
    } catch (e) {
      console.error('❌ Failed to save config:', e);
    }
  }
}
