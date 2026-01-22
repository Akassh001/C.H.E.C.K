# ONNX Model Download Guide

This folder should contain the following models for multi-modal analysis.

## Current Models (Text Analysis)
These are already present:
- ✅ `threat_agent.onnx` - Threat detection
- ✅ `fact_agent.onnx` - Fact checking
- ✅ `ai_agent.onnx` - AI content detection
- ✅ `threat_agent_tokenizer/` - Tokenizer files

---

## Required Models for Image/Audio/Video Analysis

### 🖼️ Image Analysis: CLIP ViT-B/32

**Download:**
1. Go to: https://huggingface.co/openai/clip-vit-base-patch32
2. Or use Python:
```python
from transformers import CLIPModel

model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")

# Export to ONNX
import torch
dummy_image = torch.randn(1, 3, 224, 224)
torch.onnx.export(
    model.vision_model,
    dummy_image,
    "d:/ccp-phase-1/onnx_models/clip_image.onnx",
    input_names=["pixel_values"],
    output_names=["image_embeds"]
)
```

**Expected files:**
- `clip_image.onnx` (~350MB)
- `clip_text.onnx` (~150MB) - Optional for text-image matching

---

### 🎤 Audio Analysis: Whisper Small

**Download:**
1. Install whisper: `pip install openai-whisper`
2. Export to ONNX:
```python
import whisper

model = whisper.load_model("small")
# Export requires special handling - see whisper.cpp ONNX export
```

**Alternative - Use whisper.cpp ONNX:**
1. Go to: https://huggingface.co/ggerganov/whisper.cpp
2. Download `ggml-small.bin` and convert to ONNX

**Expected files:**
- `whisper_small.onnx` (~240MB)

---

### 🎬 Video Analysis

No additional models needed - uses ffmpeg for frame extraction + image analysis per frame.

**ffmpeg is bundled** via `ffmpeg-static` npm package.

---

## Quick Download Script (Python)

```python
import os
from huggingface_hub import snapshot_download

MODEL_DIR = "d:/ccp-phase-1/onnx_models"

# Download CLIP
print("Downloading CLIP...")
snapshot_download(
    repo_id="Xenova/clip-vit-base-patch32",
    local_dir=os.path.join(MODEL_DIR, "clip"),
    allow_patterns=["*.onnx", "*.json"]
)
print("CLIP downloaded!")

print("\n⚠️ Whisper ONNX requires manual export or download from whisper.cpp repo")
```

---

## Model Status

After downloading, restart the backend. Console will show:

```
🖼️ Loading Image Analysis Models...
   ✅ CLIP Image Encoder Ready

🎤 Loading Audio Analysis Models...
   ✅ Whisper Model Ready
```

If you see warnings about missing models, the backend will fall back to heuristic analysis.
