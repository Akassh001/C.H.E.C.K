import { Injectable, OnModuleInit } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { execSync, exec } from 'child_process';
import { ThreatService } from './threat.service';

const SCRIPT_PATH = path.resolve(__dirname, '../../scripts/audio_analysis.py');

export interface AudioAnalysisResult {
  transcription: {
    text: string;
    language: string;
    duration: number;
    segments: { start: number; end: number; text: string }[];
  };
  audioFeatures: {
    mfcc_mean?: number[];
    spectral_centroid?: number;
    spectral_bandwidth?: number;
    zero_crossing_rate?: number;
    pitch_mean?: number;
    pitch_std?: number;
  };
  deepfakeDetection: {
    score: number;
    isLikelyFake: boolean;
    confidence: string;
    reasons: string[];
  };
  threatAnalysis: {
    risk_score: number;
    verdict: string;
    category: string;
    details: any;
  };
  overallRiskScore: number;
  verdict: string;
}

@Injectable()
export class AudioAnalysisService implements OnModuleInit {
  private pythonAvailable = false;
  private whisperAvailable = false;
  private librosaAvailable = false;

  constructor(private readonly threatService: ThreatService) { }

  async onModuleInit() {
    console.log('\n🎤 Initializing Audio Analysis Service...');
    await this.checkDependencies();
  }

  private async checkDependencies() {
    // Check if Python is available
    try {
      execSync('python --version', { stdio: 'pipe' });
      this.pythonAvailable = true;
      console.log('   ✅ Python available');
    } catch {
      try {
        execSync('python3 --version', { stdio: 'pipe' });
        this.pythonAvailable = true;
        console.log('   ✅ Python3 available');
      } catch {
        console.warn('   ⚠️ Python not found - audio analysis will be limited');
      }
    }

    // Check for whisper and librosa
    if (this.pythonAvailable) {
      try {
        execSync('python -c "import whisper"', { stdio: 'pipe' });
        this.whisperAvailable = true;
        console.log('   ✅ Whisper installed');
      } catch {
        console.warn('   ⚠️ Whisper not installed: pip install openai-whisper');
      }

      try {
        execSync('python -c "import librosa"', { stdio: 'pipe' });
        this.librosaAvailable = true;
        console.log('   ✅ Librosa installed');
      } catch {
        console.warn('   ⚠️ Librosa not installed: pip install librosa');
      }
    }

    console.log(`   📁 Script path: ${SCRIPT_PATH}`);
    console.log(`   Script exists: ${fs.existsSync(SCRIPT_PATH) ? '✅' : '❌'}`);
  }

  async analyzeAudio(audioBuffer: Buffer, filename: string): Promise<AudioAnalysisResult> {
    console.log('\n🔬 Analyzing Audio...');
    console.log(`   📄 File: ${filename}`);
    console.log(`   📦 Size: ${(audioBuffer.length / 1024).toFixed(2)} KB`);

    // Save buffer to temp file
    const tempDir = os.tmpdir();
    const tempPath = path.join(tempDir, `check_audio_${Date.now()}_${filename}`);
    fs.writeFileSync(tempPath, audioBuffer);

    try {
      if (this.pythonAvailable && fs.existsSync(SCRIPT_PATH)) {
        // Call Python script for full analysis
        console.log('   🐍 Running Python audio analysis...');
        const result = await this.runPythonAnalysis(tempPath);

        // Run threat analysis on transcribed text
        let threatAnalysis = {
          risk_score: 0,
          verdict: 'Safe',
          category: 'Audio',
          details: {}
        };

        if (result.transcription?.text && result.transcription.text.length > 10) {
          console.log('   📝 Analyzing transcribed text for threats...');
          threatAnalysis = await this.threatService.analyze(result.transcription.text);
        }

        // Combine deepfake score with threat analysis
        // Python returns snake_case: deepfake_detection, is_likely_fake
        const deepfakeData = result.deepfake_detection || result.deepfakeDetection || {};
        const deepfakeRisk = (deepfakeData.score || 0) / 100;
        const textRisk = threatAnalysis.risk_score;
        const overallRisk = Math.max(deepfakeRisk * 0.6 + textRisk * 0.4, deepfakeRisk, textRisk);

        console.log('   📊 Deepfake score:', deepfakeData.score, '| Is fake:', deepfakeData.is_likely_fake);
        console.log('   📊 Overall risk:', Math.round(overallRisk * 100));

        let verdict = 'Safe';
        if (deepfakeData.is_likely_fake) verdict = 'CRITICAL - Possible AI-Generated Voice';
        else if (overallRisk > 0.7) verdict = 'CRITICAL THREAT';
        else if (overallRisk > 0.5) verdict = 'High Risk';
        else if (overallRisk > 0.3) verdict = 'Moderate Risk';
        else if (overallRisk > 0.15) verdict = 'Low Risk';

        return {
          transcription: {
            text: result.transcription?.text || '',
            language: result.transcription?.language || 'unknown',
            duration: result.duration || 0,
            segments: result.transcription?.segments || []
          },
          audioFeatures: result.audio_features || {},
          deepfakeDetection: {
            score: deepfakeData.score || 0,
            isLikelyFake: deepfakeData.is_likely_fake || false,
            confidence: deepfakeData.confidence || 'Unknown',
            reasons: deepfakeData.reasons || []
          },
          threatAnalysis: {
            risk_score: threatAnalysis.risk_score,
            verdict: threatAnalysis.verdict,
            category: threatAnalysis.category,
            details: threatAnalysis.details
          },
          overallRiskScore: Math.round(overallRisk * 100),
          verdict
        };
      } else {
        console.log('   ⚠️ Python or script not available, using placeholder');
        return this.placeholderAnalysis(filename);
      }
    } catch (error) {
      console.error('   ❌ Audio analysis error:', error.message);
      return this.placeholderAnalysis(filename, error.message);
    } finally {
      // Cleanup temp file
      try { fs.unlinkSync(tempPath); } catch { }
    }
  }

  private runPythonAnalysis(audioPath: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
      const cmd = `${pythonCmd} "${SCRIPT_PATH}" "${audioPath}"`;

      exec(cmd, { maxBuffer: 1024 * 1024 * 10, timeout: 300000 }, (error, stdout, stderr) => {
        if (stderr) console.log('   Python stderr:', stderr);

        if (error) {
          reject(new Error(`Python script failed: ${error.message}`));
          return;
        }

        try {
          const result = JSON.parse(stdout);
          resolve(result);
        } catch (e) {
          reject(new Error(`Failed to parse Python output: ${stdout.substring(0, 200)}`));
        }
      });
    });
  }

  private placeholderAnalysis(filename: string, errorMsg?: string): AudioAnalysisResult {
    const message = errorMsg
      ? `Analysis failed: ${errorMsg}`
      : 'Python dependencies not available. Install: pip install openai-whisper librosa';

    return {
      transcription: {
        text: message,
        language: 'unknown',
        duration: 0,
        segments: []
      },
      audioFeatures: {},
      deepfakeDetection: {
        score: 0,
        isLikelyFake: false,
        confidence: 'Unknown',
        reasons: ['Unable to analyze - dependencies missing']
      },
      threatAnalysis: {
        risk_score: 0,
        verdict: 'Unable to analyze',
        category: 'Unknown',
        details: { error: message }
      },
      overallRiskScore: 0,
      verdict: 'Unable to analyze'
    };
  }
}
