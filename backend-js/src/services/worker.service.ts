import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

// Supported worker types
export type WorkerType = 'telegram' | 'x' | 'reddit' | 'discord' | 'bluesky';

interface WorkerInfo {
  process: ChildProcess | null;
  logs: string[];
  scriptPath: string;
  displayName: string;
}

@Injectable()
export class WorkerService implements OnModuleDestroy {
  private workers: Map<WorkerType, WorkerInfo> = new Map();
  private maxLogs = 100;

  constructor() {
    // Initialize worker configurations
    const projectRoot = path.resolve(process.cwd(), '..');

    this.workers.set('telegram', {
      process: null,
      logs: [],
      scriptPath: path.join(projectRoot, 'workers', 'telegram_worker.py'),
      displayName: 'Telegram Worker'
    });

    this.workers.set('x', {
      process: null,
      logs: [],
      scriptPath: path.join(projectRoot, 'workers', 'x_worker.py'),
      displayName: 'X (Twitter) Worker'
    });

    this.workers.set('reddit', {
      process: null,
      logs: [],
      scriptPath: path.join(projectRoot, 'workers', 'reddit_worker.py'),
      displayName: 'Reddit Worker'
    });

    this.workers.set('discord', {
      process: null,
      logs: [],
      scriptPath: path.join(projectRoot, 'workers', 'discord_worker.py'),
      displayName: 'Discord Worker'
    });

    this.workers.set('bluesky', {
      process: null,
      logs: [],
      scriptPath: path.join(projectRoot, 'workers', 'bluesky_worker.py'),
      displayName: 'Bluesky Worker'
    });
  }

  // Get status for a specific worker
  getWorkerStatus(type: WorkerType) {
    const worker = this.workers.get(type);
    if (!worker) {
      return { error: `Unknown worker type: ${type}` };
    }

    return {
      type,
      name: worker.displayName,
      running: worker.process !== null && !worker.process.killed,
      pid: worker.process?.pid || null,
      uptime: worker.process ? 'Active' : null,
      logs: worker.logs.slice(-20)
    };
  }

  // Get status for all workers (legacy compatibility)
  getStatus() {
    return this.getWorkerStatus('telegram');
  }

  // Get status for all workers
  getAllStatuses() {
    const statuses: Record<string, any> = {};
    for (const [type] of this.workers) {
      statuses[type] = this.getWorkerStatus(type);
    }
    return statuses;
  }

  // Start a specific worker
  async startWorker(type: WorkerType): Promise<{ success: boolean; message: string; pid?: number }> {
    const worker = this.workers.get(type);
    if (!worker) {
      return { success: false, message: `Unknown worker type: ${type}` };
    }

    if (worker.process && !worker.process.killed) {
      return { success: false, message: `${worker.displayName} is already running`, pid: worker.process.pid };
    }

    try {
      console.log(`🚀 Starting ${worker.displayName}:`, worker.scriptPath);
      worker.logs = [];
      this.addLog(type, `Starting ${worker.displayName} at ${worker.scriptPath}...`);

      // Check if file exists
      if (!fs.existsSync(worker.scriptPath)) {
        throw new Error(`Worker file not found at ${worker.scriptPath}`);
      }

      // Spawn Python process using poetry for proper venv
      // Use 'poetry run python' to ensure dependencies are available
      const projectRoot = path.resolve(process.cwd(), '..');
      worker.process = spawn('poetry', ['run', 'python', worker.scriptPath], {
        cwd: projectRoot, // Run from project root where pyproject.toml is
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: false,
        shell: true, // Use shell on Windows for poetry
        env: { ...process.env, PYTHONUNBUFFERED: '1' }
      });

      // Capture stdout
      worker.process.stdout?.on('data', (data) => {
        const lines = data.toString().split('\n').filter((l: string) => l.trim());
        lines.forEach((line: string) => {
          console.log(`[${type.toUpperCase()}]`, line);
          this.addLog(type, line);
        });
      });

      // Capture stderr
      worker.process.stderr?.on('data', (data) => {
        const lines = data.toString().split('\n').filter((l: string) => l.trim());
        lines.forEach((line: string) => {
          console.error(`[${type.toUpperCase()} ERROR]`, line);
          this.addLog(type, `ERROR: ${line}`);
        });
      });

      // Handle process exit
      worker.process.on('close', (code) => {
        console.log(`[${type.toUpperCase()}] Process exited with code ${code}`);
        this.addLog(type, `Process exited with code ${code}`);
        worker.process = null;
      });

      worker.process.on('error', (err) => {
        console.error(`[${type.toUpperCase()}] Failed to start:`, err);
        this.addLog(type, `Failed to start: ${err.message}`);
        worker.process = null;
      });

      // Give it a moment to start
      await new Promise(resolve => setTimeout(resolve, 1000));

      if (worker.process && !worker.process.killed) {
        this.addLog(type, `${worker.displayName} started with PID: ${worker.process.pid}`);
        return {
          success: true,
          message: `${worker.displayName} started successfully`,
          pid: worker.process.pid
        };
      } else {
        return { success: false, message: `${worker.displayName} failed to start` };
      }

    } catch (error: any) {
      console.error(`Failed to start ${worker.displayName}:`, error);
      this.addLog(type, `Error: ${error.message}`);
      return { success: false, message: error.message };
    }
  }

  // Stop a specific worker
  async stopWorker(type: WorkerType): Promise<{ success: boolean; message: string }> {
    const worker = this.workers.get(type);
    if (!worker) {
      return { success: false, message: `Unknown worker type: ${type}` };
    }

    if (!worker.process || worker.process.killed) {
      return { success: false, message: `${worker.displayName} is not running` };
    }

    try {
      const pid = worker.process.pid;
      console.log(`🛑 Stopping ${worker.displayName}, PID:`, pid);
      this.addLog(type, 'Stopping worker...');

      // Kill the process
      worker.process.kill('SIGTERM');

      // Force kill after 3 seconds if still running
      const processRef = worker.process;
      setTimeout(() => {
        if (processRef && !processRef.killed) {
          processRef.kill('SIGKILL');
        }
      }, 3000);

      worker.process = null;
      this.addLog(type, 'Worker stopped');

      return { success: true, message: `${worker.displayName} stopped (PID: ${pid})` };

    } catch (error: any) {
      console.error(`Failed to stop ${worker.displayName}:`, error);
      return { success: false, message: error.message };
    }
  }

  // Send input to a running worker (e.g., specific codes for 2FA)
  async sendInput(type: WorkerType, input: string): Promise<{ success: boolean; message: string }> {
    const worker = this.workers.get(type);
    if (!worker) {
      return { success: false, message: `Unknown worker type: ${type}` };
    }

    if (!worker.process || worker.process.killed) {
      return { success: false, message: `${worker.displayName} is not running` };
    }

    try {
      if (worker.process.stdin) {
        // Append newline if missing, as usually expected by terminals
        const formattedInput = input.endsWith('\n') ? input : `${input}\n`;
        worker.process.stdin.write(formattedInput);
        this.addLog(type, `> [INPUT SENT] ${input}`);
        return { success: true, message: 'Input sent successfully' };
      } else {
        return { success: false, message: 'Worker stdin is not available' };
      }
    } catch (error: any) {
      console.error(`failed to send input to ${worker.displayName}:`, error);
      return { success: false, message: error.message };
    }
  }

  // Legacy methods for backward compatibility
  async start(): Promise<{ success: boolean; message: string; pid?: number }> {
    return this.startWorker('telegram');
  }

  async stop(): Promise<{ success: boolean; message: string }> {
    return this.stopWorker('telegram');
  }

  private addLog(type: WorkerType, message: string) {
    const worker = this.workers.get(type);
    if (!worker) return;

    const timestamp = new Date().toLocaleTimeString();
    worker.logs.push(`[${timestamp}] ${message}`);
    if (worker.logs.length > this.maxLogs) {
      worker.logs.shift();
    }
  }

  // Cleanup on module destroy
  onModuleDestroy() {
    for (const [type, worker] of this.workers) {
      if (worker.process && !worker.process.killed) {
        console.log(`🧹 Cleaning up ${worker.displayName} on shutdown`);
        worker.process.kill('SIGTERM');
      }
    }
  }
}
