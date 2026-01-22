import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as sharp from 'sharp';
import * as path from 'path';
import * as fs from 'fs';
import { execSync } from 'child_process';

/**
 * ONNX Video Detector Service
 * Detects AI-generated/Deepfake videos using frame-based ViT analysis
 */
@Injectable()
export class ONNXVideoDetector implements OnModuleInit {
  private readonly logger = new Logger(ONNXVideoDetector.name);
  private session: ort.InferenceSession | null = null;
  private readonly modelPath: string;
  private readonly imageSize = 224;
  private readonly framesPerVideo = 10;

  // ImageNet normalization values
  private readonly mean = [0.485, 0.456, 0.406];
  private readonly std = [0.229, 0.224, 0.225];

  constructor() {
    // Video detector uses the same model architecture as image detector
    const quantizedPath = path.join(process.cwd(), 'onnx_models', 'video_detector_quantized.onnx');
    const fullPath = path.join(process.cwd(), 'onnx_models', 'video_detector.onnx');
    // Fallback to image detector if video-specific model not available
    const imageQuantized = path.join(process.cwd(), 'onnx_models', 'image_detector_quantized.onnx');
    const imageFull = path.join(process.cwd(), 'onnx_models', 'image_detector.onnx');

    if (fs.existsSync(quantizedPath)) {
      this.modelPath = quantizedPath;
    } else if (fs.existsSync(fullPath)) {
      this.modelPath = fullPath;
    } else if (fs.existsSync(imageQuantized)) {
      this.modelPath = imageQuantized;
      this.logger.log('Using image detector model for video analysis');
    } else if (fs.existsSync(imageFull)) {
      this.modelPath = imageFull;
      this.logger.log('Using image detector model for video analysis');
    } else {
      this.modelPath = '';
    }
  }

  async onModuleInit() {
    await this.loadModel();
  }

  private async loadModel(): Promise<void> {
    if (!this.modelPath) {
      this.logger.warn('⚠️ Video detector model not found. Run Colab notebook to train and export model.');
      return;
    }

    try {
      this.session = await ort.InferenceSession.create(this.modelPath, {
        executionProviders: ['cpu'],
        graphOptimizationLevel: 'all',
      });
      this.logger.log(`✅ Video detector loaded: ${path.basename(this.modelPath)}`);
    } catch (error) {
      this.logger.error(`❌ Failed to load video detector: ${error}`);
    }
  }

  /**
   * Extract frames from video using ffmpeg
   * Requires ffmpeg to be installed on the system
   */
  private async extractFrames(videoPath: string, numFrames: number = this.framesPerVideo): Promise<Buffer[]> {
    const frames: Buffer[] = [];
    const tempDir = path.join(process.cwd(), 'temp_frames');

    // Create temp directory
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    try {
      // Get video duration using ffprobe
      const durationCmd = `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${videoPath}"`;
      const durationStr = execSync(durationCmd, { encoding: 'utf-8' }).trim();
      const duration = parseFloat(durationStr);

      // Calculate frame timestamps (evenly spaced)
      const timestamps = [];
      for (let i = 0; i < numFrames; i++) {
        timestamps.push((duration * i) / numFrames);
      }

      // Extract frames at each timestamp
      for (let i = 0; i < timestamps.length; i++) {
        const outputPath = path.join(tempDir, `frame_${i}.jpg`);
        const extractCmd = `ffmpeg -y -ss ${timestamps[i]} -i "${videoPath}" -vframes 1 -q:v 2 "${outputPath}"`;

        try {
          execSync(extractCmd, { stdio: 'pipe' });
          if (fs.existsSync(outputPath)) {
            frames.push(fs.readFileSync(outputPath));
            fs.unlinkSync(outputPath); // Clean up
          }
        } catch (e) {
          // Frame extraction might fail near end of video
        }
      }
    } catch (error) {
      this.logger.error(`Error extracting frames: ${error}`);
    }

    // Cleanup temp directory
    try {
      fs.rmdirSync(tempDir);
    } catch (e) { }

    return frames;
  }

  /**
   * Preprocess image for ViT model
   */
  private async preprocessImage(imageBuffer: Buffer): Promise<Float32Array> {
    const { data } = await sharp(imageBuffer)
      .resize(this.imageSize, this.imageSize, { fit: 'cover' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const pixels = new Float32Array(3 * this.imageSize * this.imageSize);

    for (let c = 0; c < 3; c++) {
      for (let h = 0; h < this.imageSize; h++) {
        for (let w = 0; w < this.imageSize; w++) {
          const srcIdx = (h * this.imageSize + w) * 3 + c;
          const dstIdx = c * this.imageSize * this.imageSize + h * this.imageSize + w;
          pixels[dstIdx] = (data[srcIdx] / 255.0 - this.mean[c]) / this.std[c];
        }
      }
    }

    return pixels;
  }

  /**
   * Run inference on a single frame
   */
  private async predictFrame(frameBuffer: Buffer): Promise<number> {
    if (!this.session) return 0.5;

    const inputData = await this.preprocessImage(frameBuffer);
    const inputTensor = new ort.Tensor('float32', inputData, [1, 3, this.imageSize, this.imageSize]);
    const results = await this.session.run({ pixel_values: inputTensor });
    const logits = results.logits.data as Float32Array;

    const maxLogit = Math.max(...logits);
    const expLogits = Array.from(logits).map(l => Math.exp(l - maxLogit));
    const sumExp = expLogits.reduce((a, b) => a + b, 0);
    const probs = expLogits.map(e => e / sumExp);

    return probs[1]; // Probability of being fake
  }

  /**
   * Run inference on a video
   * @param videoPath - Path to video file
   */
  async predict(videoPath: string): Promise<{
    label: string;
    confidence: number;
    isDeepfake: boolean;
    framesAnalyzed: number;
    frameResults: Array<{ frame: number; fakeProbability: number }>;
    suspiciousFrames: number[];
  }> {
    if (!this.session) {
      return {
        label: 'unknown',
        confidence: 0,
        isDeepfake: false,
        framesAnalyzed: 0,
        frameResults: [],
        suspiciousFrames: [],
      };
    }

    try {
      // Extract frames
      const frames = await this.extractFrames(videoPath);

      if (frames.length === 0) {
        return {
          label: 'error',
          confidence: 0,
          isDeepfake: false,
          framesAnalyzed: 0,
          frameResults: [],
          suspiciousFrames: [],
        };
      }

      // Analyze each frame
      const frameResults: Array<{ frame: number; fakeProbability: number }> = [];
      const fakeProbabilities: number[] = [];

      for (let i = 0; i < frames.length; i++) {
        const fakeProb = await this.predictFrame(frames[i]);
        fakeProbabilities.push(fakeProb);
        frameResults.push({
          frame: i + 1,
          fakeProbability: Math.round(fakeProb * 1000) / 1000,
        });
      }

      // Aggregate results (average probability)
      const avgFakeProb = fakeProbabilities.reduce((a, b) => a + b, 0) / fakeProbabilities.length;
      const isDeepfake = avgFakeProb > 0.5;

      // Find suspicious frames (probability > 0.7)
      const suspiciousFrames = frameResults
        .filter(r => r.fakeProbability > 0.7)
        .map(r => r.frame);

      return {
        label: isDeepfake ? 'Deepfake Video' : 'Real Video',
        confidence: Math.round((isDeepfake ? avgFakeProb : 1 - avgFakeProb) * 1000) / 1000,
        isDeepfake,
        framesAnalyzed: frames.length,
        frameResults,
        suspiciousFrames,
      };
    } catch (error) {
      this.logger.error(`Inference error: ${error}`);
      throw error;
    }
  }

  /**
   * Check if model is loaded and ready
   */
  isReady(): boolean {
    return this.session !== null;
  }
}
