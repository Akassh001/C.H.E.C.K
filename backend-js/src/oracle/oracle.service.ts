import { Injectable } from '@nestjs/common';

export interface OracleResponse {
  text: string;
  action?: string;
  data?: any;
}

@Injectable()
export class OracleService {
  processCommand(command: string): OracleResponse {
    const cmd = command.toLowerCase();

    if (cmd.includes('status report') || cmd.includes('report status')) {
      return {
        text: 'All systems operational. Network traffic is stable. No active intrusions detected from external vectors.',
        action: 'status_nominal',
      };
    }

    if (cmd.includes('system diagnostic') || cmd.includes('scan system')) {
      return {
        text: 'Initiating full system diagnostic... scanning sub-routines... Optimization at 98%. Latency is minimal.',
        action: 'system_scan',
      };
    }

    if (cmd.includes('defcon 1') || cmd.includes('critical threat')) {
      return {
        text: 'Warning. DEFCON 1 declared. Engaging active countermeasures. All non-essential personnel to safe zones.',
        action: 'defcon_1',
        data: { alertLevel: 'critical' }
      };
    }

    if (cmd.includes('defcon 5') || cmd.includes('stand down')) {
      return {
        text: 'Stand down confirmed. Returning to standard monitoring protocols. DEFCON 5 active.',
        action: 'defcon_5',
        data: { alertLevel: 'normal' }
      };
    }

    if (cmd.includes('lockdown') || cmd.includes('initiate lockdown')) {
      return {
        text: 'Lockdown sequence initiated. Sealing all external ports. Encryption protocols rotated. Facility is secure.',
        action: 'initiate_lockdown',
      };
    }

    if (cmd.includes('override') || cmd.includes('authorize')) {
      return {
        text: 'Authorization code accepted. Protocols overridden. You have full command authority.',
        action: 'override_auth'
      }
    }

    return {
      text: 'Command not recognized. Please restate your directive.',
      action: 'unknown_command',
    };
  }
}
