import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as ort from 'onnxruntime-node';
import * as sharp from 'sharp';
import * as path from 'path';
import * as fs from 'fs';

/**
 * ONNX Image Detector Service
 * Detects AI-generated/Deepfake images using a Vision Transformer model
 */
@Injectable()
export class ONNXImageDetector implements OnModuleInit {
  private readonly logger = new Logger(ONNXImageDetector.name);
  private session: ort.InferenceSession | null = null;
  private readonly modelPath: string;
  private readonly imageSize = 224;

  // ImageNet normalization values
  private readonly mean = [0.485, 0.456, 0.406];
  private readonly std = [0.229, 0.224, 0.225];

  constructor() {
    // Try quantized model first, fall back to full model
    const quantizedPath = path.join(process.cwd(), 'onnx_models', 'image_detector_quantized.onnx');
    const fullPath = path.join(process.cwd(), 'onnx_models', 'image_detector.onnx');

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
      this.logger.warn('⚠️ Image detector model not found. Run Colab notebook to train and export model.');
      return;
    }

    try {
      this.session = await ort.InferenceSession.create(this.modelPath, {
        executionProviders: ['cpu'], // Use 'cuda' if GPU available
        graphOptimizationLevel: 'all',
      });
      this.logger.log(`✅ Image detector loaded: ${path.basename(this.modelPath)}`);
    } catch (error) {
      this.logger.error(`❌ Failed to load image detector: ${error}`);
    }
  }

  /**
   * Preprocess image for ViT model
   * Resize to 224x224, normalize with ImageNet mean/std
   */
  private async preprocessImage(imageBuffer: Buffer): Promise<Float32Array> {
    // Resize and get raw pixel data
    const { data, info } = await sharp(imageBuffer)
      .resize(this.imageSize, this.imageSize, { fit: 'cover' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const pixels = new Float32Array(3 * this.imageSize * this.imageSize);

    // Convert to CHW format and normalize
    for (let c = 0; c < 3; c++) {
      for (let h = 0; h < this.imageSize; h++) {
        for (let w = 0; w < this.imageSize; w++) {
          const srcIdx = (h * this.imageSize + w) * 3 + c;
          const dstIdx = c * this.imageSize * this.imageSize + h * this.imageSize + w;

          // Normalize: (pixel/255 - mean) / std
          pixels[dstIdx] = (data[srcIdx] / 255.0 - this.mean[c]) / this.std[c];
        }
      }
    }

    return pixels;
  }

  /**
   * Run inference on an image
   * @param imageBuffer - Image as Buffer (from file or upload)
   * @returns Detection result with label, confidence, and boolean flags
   */
  async predict(imageBuffer: Buffer): Promise<{
    label: string;
    confidence: number;
    isAI: boolean;
    isFake: boolean;
  }> {
    if (!this.session) {
      return {
        label: 'unknown',
        confidence: 0,
        isAI: false,
        isFake: false,
      };
    }

    try {
      // Preprocess
      const inputData = await this.preprocessImage(imageBuffer);

      // Create tensor [1, 3, 224, 224]
      const inputTensor = new ort.Tensor('float32', inputData, [1, 3, this.imageSize, this.imageSize]);

      // Run inference
      const results = await this.session.run({ pixel_values: inputTensor });
      const logits = results.logits.data as Float32Array;

      // Softmax
      const maxLogit = Math.max(...logits);
      const expLogits = Array.from(logits).map(l => Math.exp(l - maxLogit));
      const sumExp = expLogits.reduce((a, b) => a + b, 0);
      const probs = expLogits.map(e => e / sumExp);

      // Get prediction (class 0 = real, class 1 = fake/AI)
      const predictedClass = probs[1] > probs[0] ? 1 : 0;
      const confidence = probs[predictedClass];

      return {
        label: predictedClass === 1 ? 'AI Generated' : 'Real',
        confidence: Math.round(confidence * 1000) / 1000,
        isAI: predictedClass === 1,
        isFake: predictedClass === 1,
      };
    } catch (error) {
      this.logger.error(`Inference error: ${error}`);
      throw error;
    }
  }

  /**
   * Predict from file path
   */
  async predictFromPath(imagePath: string): Promise<{
    label: string;
    confidence: number;
    isAI: boolean;
    isFake: boolean;
  }> {
    const imageBuffer = fs.readFileSync(imagePath);
    return this.predict(imageBuffer);
  }

  /**
   * Check if model is loaded and ready
   */
  isReady(): boolean {
    return this.session !== null;
  }
}
