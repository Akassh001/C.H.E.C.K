import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as path from 'path';
import * as fs from 'fs';

/**
 * ONNX Audio Detector Service
 * Detects AI-generated/Deepfake audio using Wav2Vec2 model
 */
@Injectable()
export class ONNXAudioDetector implements OnModuleInit {
  private readonly logger = new Logger(ONNXAudioDetector.name);
  private session: ort.InferenceSession | null = null;
  private readonly modelPath: string;
  private readonly sampleRate = 16000;
  private readonly maxLength = 16000 * 5; // 5 seconds

  constructor() {
    const quantizedPath = path.join(process.cwd(), 'onnx_models', 'audio_detector_quantized.onnx');
    const fullPath = path.join(process.cwd(), 'onnx_models', 'audio_detector.onnx');

    if (fs.existsSync(quantizedPath)) {
      this.modelPath = quantizedPath;
    } else if (fs.existsSync(fullPath)) {
      this.modelPath = fullPath;
    } else {
      this.modelPath = '';
    }
  }

  async onModuleInit() {
    await this.loadModel();
  }

  private async loadModel(): Promise<void> {
    if (!this.modelPath) {
      this.logger.warn('⚠️ Audio detector model not found. Run Colab notebook to train and export model.');
      return;
    }

    try {
      this.session = await ort.InferenceSession.create(this.modelPath, {
        executionProviders: ['cpu'],
        graphOptimizationLevel: 'all',
      });
      this.logger.log(`✅ Audio detector loaded: ${path.basename(this.modelPath)}`);
    } catch (error) {
      this.logger.error(`❌ Failed to load audio detector: ${error}`);
    }
  }

  /**
   * Preprocess raw audio samples
   * Audio should already be resampled to 16kHz mono
   */
  private preprocessAudio(samples: Float32Array): Float32Array {
    // Pad or truncate to fixed length
    if (samples.length > this.maxLength) {
      return samples.slice(0, this.maxLength);
    } else if (samples.length < this.maxLength) {
      const padded = new Float32Array(this.maxLength);
      padded.set(samples);
      return padded;
    }
    return samples;
  }

  /**
   * Read WAV file and extract samples
   * Note: For production, use a proper audio library
   */
  private async readWavFile(filePath: string): Promise<Float32Array> {
    const buffer = fs.readFileSync(filePath);

    // Simple WAV parser (assumes 16-bit PCM mono)
    // For production, use wavefile or fluent-ffmpeg
    const dataView = new DataView(buffer.buffer);

    // Skip WAV header (44 bytes for standard WAV)
    const headerSize = 44;
    const numSamples = (buffer.length - headerSize) / 2;
    const samples = new Float32Array(numSamples);

    for (let i = 0; i < numSamples; i++) {
      // Read 16-bit signed integer and normalize to [-1, 1]
      const sample = dataView.getInt16(headerSize + i * 2, true);
      samples[i] = sample / 32768.0;
    }

    return samples;
  }

  /**
   * Run inference on audio samples
   * @param samples - Raw audio samples (Float32Array, 16kHz mono)
   */
  async predict(samples: Float32Array): Promise<{
    label: string;
    confidence: number;
    isDeepfake: boolean;
  }> {
    if (!this.session) {
      return {
        label: 'unknown',
        confidence: 0,
        isDeepfake: false,
      };
    }

    try {
      // Preprocess
      const inputData = this.preprocessAudio(samples);

      // Create tensor [1, sequence_length]
      const inputTensor = new ort.Tensor('float32', inputData, [1, inputData.length]);

      // Run inference
      const results = await this.session.run({ input_values: inputTensor });
      const logits = results.logits.data as Float32Array;

      // Softmax
      const maxLogit = Math.max(...logits);
      const expLogits = Array.from(logits).map(l => Math.exp(l - maxLogit));
      const sumExp = expLogits.reduce((a, b) => a + b, 0);
      const probs = expLogits.map(e => e / sumExp);

      // Get prediction
      const predictedClass = probs[1] > probs[0] ? 1 : 0;
      const confidence = probs[predictedClass];

      return {
        label: predictedClass === 1 ? 'Deepfake Audio' : 'Real Audio',
        confidence: Math.round(confidence * 1000) / 1000,
        isDeepfake: predictedClass === 1,
      };
    } catch (error) {
      this.logger.error(`Inference error: ${error}`);
      throw error;
    }
  }

  /**
   * Predict from WAV file path
   */
  async predictFromPath(audioPath: string): Promise<{
    label: string;
    confidence: number;
    isDeepfake: boolean;
  }> {
    const samples = await this.readWavFile(audioPath);
    return this.predict(samples);
  }

  /**
   * Check if model is loaded and ready
   */
  isReady(): boolean {
    return this.session !== null;
  }
}
