import { Injectable } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { ImageAnalysisService, ImageAnalysisResult } from './image-analysis.service';
import { AudioAnalysisService, AudioAnalysisResult } from './audio-analysis.service';

// Use ffmpeg-static for cross-platform ffmpeg binary
let ffmpegPath: string;
try {
  ffmpegPath = require('ffmpeg-static');
} catch {
  ffmpegPath = 'ffmpeg'; // Fallback to system ffmpeg
}

export interface VideoAnalysisResult {
  metadata: {
    duration: number;
    width: number;
    height: number;
    fps: number;
    format: string;
  };
  frameAnalysis: {
    totalFrames: number;
    sampledFrames: number;
    frameResults: ImageAnalysisResult[];
    aggregatedScores: {
      aiGenerated: number;
      deepfake: number;
      violence: number;
      nudity: number;
    };
  };
  audioAnalysis: AudioAnalysisResult | null;
  timeline: {
    timestamp: number;
    riskScore: number;
    flags: string[];
  }[];
  overallRiskScore: number;
  verdict: string;
}

@Injectable()
export class VideoAnalysisService {
  constructor(
    private readonly imageService: ImageAnalysisService,
    private readonly audioService: AudioAnalysisService,
  ) { }

  async analyzeVideo(videoBuffer: Buffer, filename: string): Promise<VideoAnalysisResult> {
    console.log('\n🎬 Analyzing Video...');
    console.log(`   📄 File: ${filename}`);
    console.log(`   📦 Size: ${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB`);

    // Save buffer to temp file for ffmpeg processing
    const tempDir = os.tmpdir();
    const tempVideoPath = path.join(tempDir, `check_video_${Date.now()}${path.extname(filename)}`);
    const tempFrameDir = path.join(tempDir, `check_frames_${Date.now()}`);
    const tempAudioPath = path.join(tempDir, `check_audio_${Date.now()}.wav`);

    try {
      fs.writeFileSync(tempVideoPath, videoBuffer);
      fs.mkdirSync(tempFrameDir, { recursive: true });

      // Extract metadata
      const metadata = await this.getVideoMetadata(tempVideoPath);
      console.log(`   ⏱️ Duration: ${metadata.duration}s`);
      console.log(`   📐 Resolution: ${metadata.width}x${metadata.height}`);

      // Extract keyframes (1 per 2 seconds)
      const frameFiles = await this.extractFrames(tempVideoPath, tempFrameDir, 0.5);
      console.log(`   🖼️ Extracted ${frameFiles.length} frames`);

      // Analyze each frame
      const frameResults: ImageAnalysisResult[] = [];
      const timeline: { timestamp: number; riskScore: number; flags: string[] }[] = [];

      for (let i = 0; i < frameFiles.length; i++) {
        const framePath = frameFiles[i];
        const frameBuffer = fs.readFileSync(framePath);
        const result = await this.imageService.analyzeImage(frameBuffer);
        frameResults.push(result);

        const timestamp = i * 2; // 1 frame per 2 seconds
        const flags: string[] = [];
        if (result.isAIGenerated.probability > 50) flags.push('AI-Generated');
        if (result.isDeepfake.probability > 50) flags.push('Deepfake');
        if (result.safetyFlags.violence > 50) flags.push('Violence');
        if (result.safetyFlags.nudity > 50) flags.push('NSFW');

        timeline.push({
          timestamp,
          riskScore: result.overallRiskScore,
          flags
        });
      }

      // Aggregate frame scores
      const aggregatedScores = {
        aiGenerated: this.averageScore(frameResults, r => r.isAIGenerated.probability),
        deepfake: this.averageScore(frameResults, r => r.isDeepfake.probability),
        violence: this.averageScore(frameResults, r => r.safetyFlags.violence),
        nudity: this.averageScore(frameResults, r => r.safetyFlags.nudity),
      };

      // Extract and analyze audio
      let audioAnalysis: AudioAnalysisResult | null = null;
      try {
        await this.extractAudio(tempVideoPath, tempAudioPath);
        if (fs.existsSync(tempAudioPath)) {
          const audioBuffer = fs.readFileSync(tempAudioPath);
          audioAnalysis = await this.audioService.analyzeAudio(audioBuffer, 'extracted_audio.wav');
        }
      } catch (e) {
        console.log('   ⚠️ No audio track found or extraction failed');
      }

      // Calculate overall risk
      const maxFrameRisk = Math.max(...frameResults.map(r => r.overallRiskScore));
      const avgFrameRisk = this.averageScore(frameResults, r => r.overallRiskScore);
      const audioRisk = audioAnalysis?.overallRiskScore || 0;

      const overallRisk = Math.round(maxFrameRisk * 0.4 + avgFrameRisk * 0.3 + audioRisk * 0.3);

      let verdict = 'Safe';
      if (overallRisk > 70) verdict = 'CRITICAL - Manipulated/Harmful Video';
      else if (overallRisk > 50) verdict = 'High Risk';
      else if (overallRisk > 30) verdict = 'Moderate Risk';

      // Cleanup temp files
      this.cleanup(tempVideoPath, tempFrameDir, tempAudioPath);

      return {
        metadata,
        frameAnalysis: {
          totalFrames: Math.round(metadata.duration * metadata.fps),
          sampledFrames: frameResults.length,
          frameResults,
          aggregatedScores,
        },
        audioAnalysis,
        timeline,
        overallRiskScore: overallRisk,
        verdict
      };
    } catch (error) {
      console.error('   ❌ Video analysis failed:', error.message);
      this.cleanup(tempVideoPath, tempFrameDir, tempAudioPath);
      throw error;
    }
  }

  private async getVideoMetadata(videoPath: string): Promise<{ duration: number; width: number; height: number; fps: number; format: string }> {
    // Use ffprobe to get metadata
    const { execSync } = require('child_process');
    try {
      const ffprobePath = ffmpegPath.replace('ffmpeg', 'ffprobe');
      const cmd = `"${ffprobePath}" -v quiet -print_format json -show_format -show_streams "${videoPath}"`;
      const output = execSync(cmd, { encoding: 'utf8' });
      const data = JSON.parse(output);

      const videoStream = data.streams?.find((s: any) => s.codec_type === 'video');
      return {
        duration: parseFloat(data.format?.duration || '0'),
        width: videoStream?.width || 0,
        height: videoStream?.height || 0,
        fps: eval(videoStream?.r_frame_rate || '30/1'),
        format: data.format?.format_name || 'unknown'
      };
    } catch {
      return { duration: 10, width: 1920, height: 1080, fps: 30, format: 'unknown' };
    }
  }

  private async extractFrames(videoPath: string, outputDir: string, fps: number): Promise<string[]> {
    const { execSync } = require('child_process');
    try {
      const cmd = `"${ffmpegPath}" -i "${videoPath}" -vf "fps=${fps}" -q:v 2 "${outputDir}/frame_%04d.jpg" -y`;
      execSync(cmd, { stdio: 'pipe' });

      const files = fs.readdirSync(outputDir)
        .filter(f => f.endsWith('.jpg'))
        .map(f => path.join(outputDir, f))
        .slice(0, 30); // Limit to 30 frames max

      return files;
    } catch (e) {
      console.error('   Frame extraction failed:', e.message);
      return [];
    }
  }

  private async extractAudio(videoPath: string, outputPath: string): Promise<void> {
    const { execSync } = require('child_process');
    const cmd = `"${ffmpegPath}" -i "${videoPath}" -vn -acodec pcm_s16le -ar 16000 -ac 1 "${outputPath}" -y`;
    execSync(cmd, { stdio: 'pipe' });
  }

  private averageScore<T>(items: T[], accessor: (item: T) => number): number {
    if (items.length === 0) return 0;
    return Math.round(items.reduce((sum, item) => sum + accessor(item), 0) / items.length);
  }

  private cleanup(...paths: string[]) {
    for (const p of paths) {
      try {
        if (fs.existsSync(p)) {
          const stat = fs.statSync(p);
          if (stat.isDirectory()) {
            fs.rmSync(p, { recursive: true, force: true });
          } else {
            fs.unlinkSync(p);
          }
        }
      } catch { }
    }
  }
}
