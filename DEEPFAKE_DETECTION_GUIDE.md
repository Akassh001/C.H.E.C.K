# 🛡️ Deepfake Detection - Complete Setup Guide

> **Goal**: Train AI to detect fake images, videos, and audio
> **Time**: ~4 hours | **Cost**: Free | **Difficulty**: Easy

---

# � QUICK NAVIGATION

| Phase | What You'll Do | Time |
|:-----:|----------------|:----:|
| [1](#phase-1-create-accounts) | Create Accounts | 10 min |
| [2](#phase-2-setup-google-drive) | Setup Google Drive | 10 min |
| [3](#phase-3-download-datasets) | Download Datasets | 60 min |
| [4](#phase-4-train-image-detector) | Train Image Detector | 45 min |
| [5](#phase-5-train-audio-detector) | Train Audio Detector | 30 min |
| [6](#phase-6-train-video-detector) | Train Video Detector | 60 min |
| [7](#phase-7-deploy-to-your-app) | Deploy to App | 15 min |

---

# PHASE 1: CREATE ACCOUNTS

## ✅ Step 1.1: Create Kaggle Account

```
ACTION: Open your web browser
```

1. Go to → **https://www.kaggle.com**
2. Click the **Register** button (top right)
3. Choose **Register with Google**
4. Done! ✅

---

## ✅ Step 1.2: Get Kaggle API Key

```
ACTION: Download a special file called kaggle.json
```

1. Go to → **https://www.kaggle.com/settings**
2. Scroll down until you see **"API"** section
3. Click **"Create New Token"** button
4. A file called `kaggle.json` will download
5. **SAVE THIS FILE** - you need it later!

```
📁 Where is it? Check your Downloads folder
📄 File name: kaggle.json
```

---

# PHASE 2: SETUP GOOGLE DRIVE

## ✅ Step 2.1: Open Google Drive

```
ACTION: Create folders in Google Drive
```

1. Go to → **https://drive.google.com**
2. Sign in with your Google account

---

## ✅ Step 2.2: Create Folders

**Right-click** in empty space → **New folder**

Create these folders (one by one):

```
📁 datasets
📁 models  
📁 notebooks
```

Your Drive should look like:
```
My Drive
├── 📁 datasets
├── 📁 models
└── 📁 notebooks
```

---

## ✅ Step 2.3: Create Subfolders Inside "datasets"

1. **Double-click** the `datasets` folder to open it
2. Create 3 folders inside:

```
📁 datasets
├── 📁 image_detection
├── 📁 audio_detection
└── 📁 video_detection
```

---

## ✅ Step 2.4: Upload kaggle.json

1. Go back to **My Drive** (main page)
2. Find the `kaggle.json` file in your Downloads
3. **Drag and drop** it into Google Drive

```
My Drive
├── 📄 kaggle.json     ← Upload here!
├── 📁 datasets
├── 📁 models
└── 📁 notebooks
```

---

## ✅ Step 2.5: Upload Training Notebooks

1. On your computer, open File Explorer
2. Go to: `D:\ccp-phase-1\notebooks\`
3. You will see 3 files:
   - `train_image_detector.ipynb`
   - `train_audio_detector.ipynb`
   - `train_video_detector.ipynb`
4. **Select all 3 files** (Ctrl + click each one)
5. **Drag and drop** them into the `notebooks` folder in Google Drive

```
📁 notebooks
├── 📄 train_image_detector.ipynb
├── 📄 train_audio_detector.ipynb
└── 📄 train_video_detector.ipynb
```

---

# PHASE 3: DOWNLOAD DATASETS

## ✅ Step 3.1: Open Google Colab

```
ACTION: Open a new Colab notebook
```

1. Go to → **https://colab.research.google.com**
2. Click **"+ New Notebook"** (blue button)
3. A new blank notebook opens

## ✅ Step 3.2: Connect to Google Drive

```
ACTION: Paste code into Colab and run it
```

When you open a new Colab notebook, you'll see something like this:

```
┌─────────────────────────────────────────────────────────────┐
│  🔷 Untitled0.ipynb                                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  [ ] ← This is a CODE CELL (gray box where you type code)  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Do this:**

1. **Click inside the empty gray box** (the code cell)

2. **Type or paste this code** (copy everything below):
```python
from google.colab import drive
drive.mount('/content/drive')
```

3. **Run the code** - Do ONE of these:
   - Press **Shift + Enter** on your keyboard
   - OR click the **▶️ Play button** on the left side of the cell

4. **A popup will appear:**
   - Click **"Connect to Google Drive"**
   - Select your Google account
   - Click **"Allow"**

5. **Wait for this message:**
```
Mounted at /content/drive
```

✅ **Success!** Your Google Drive is now connected.

---

## ✅ Step 3.3: Setup Kaggle API

```
ACTION: Add a NEW code cell and paste code
```

**How to add a new cell:**
- Click **"+ Code"** button at the top left
- OR hover between cells and click **"+ Code"**

```
┌─────────────────────────────────────────────────────────────┐
│  + Code    + Text                                           │
│  ↑                                                          │
│  Click this to add a new code cell                          │
└─────────────────────────────────────────────────────────────┘
```

**Now paste this code in the new cell:**
```python
!mkdir -p ~/.kaggle
!cp "/content/drive/MyDrive/kaggle.json" ~/.kaggle/
!chmod 600 ~/.kaggle/kaggle.json
print("✅ Kaggle API ready!")
```

**Run it:** Press **Shift + Enter**

**You should see:**
```
✅ Kaggle API ready!
```

---


## ✅ Step 3.4: Download IMAGE Dataset

**Add a new cell and paste:**

```python
# This downloads 1.35 million images (takes ~30 minutes)
!kaggle datasets download -d yangsangtai/genimage \
    -p "/content/drive/MyDrive/datasets/image_detection/"

print("✅ Download complete! Now unzipping...")

!cd "/content/drive/MyDrive/datasets/image_detection/" && unzip -q genimage.zip

print("✅ Image dataset ready!")
```

Press **Shift + Enter** and wait ~30 minutes.

---

## ✅ Step 3.5: Download AUDIO Dataset

**Add a new cell and paste:**

```python
# Download ASVspoof audio dataset
!kaggle datasets download -d awsaf49/asvspoof-2019-dataset \
    -p "/content/drive/MyDrive/datasets/audio_detection/"

print("✅ Download complete! Now unzipping...")

!cd "/content/drive/MyDrive/datasets/audio_detection/" && unzip -q "*.zip"

print("✅ Audio dataset ready!")
```

Press **Shift + Enter** and wait ~15 minutes.

---

## ✅ Step 3.6: Download VIDEO Dataset

**Add a new cell and paste:**

```python
# Download FaceForensics video dataset
!kaggle datasets download -d sorokin/faceforensics \
    -p "/content/drive/MyDrive/datasets/video_detection/"

print("✅ Download complete! Now unzipping...")

!cd "/content/drive/MyDrive/datasets/video_detection/" && unzip -q "*.zip"

print("✅ Video dataset ready!")
```

Press **Shift + Enter** and wait ~20 minutes.

---

# PHASE 4: TRAIN IMAGE DETECTOR

## ✅ Step 4.1: Open the Image Training Notebook

1. Go to **Google Drive**
2. Navigate to: `notebooks` folder
3. **Right-click** on `train_image_detector.ipynb`
4. Select: **Open with** → **Google Colaboratory**

---

## ✅ Step 4.2: Enable GPU (VERY IMPORTANT!)

```
⚠️ Without GPU, training takes 10+ hours instead of 45 minutes!
```

1. Click menu: **Runtime** → **Change runtime type**
2. Under "Hardware accelerator", select: **T4 GPU**
3. Click **Save**

---

## ✅ Step 4.3: Update Dataset Path

Find the **Configuration cell** (around cell 4) that looks like:

```python
DATASET_PATH = "/content/drive/MyDrive/datasets/image_detection"
```

**Change it to match your GenImage folder:**

```python
DATASET_PATH = "/content/drive/MyDrive/datasets/image_detection/genimage"
```

---

## ✅ Step 4.4: Run All Cells

1. Click menu: **Runtime** → **Run all**
   - OR press: **Ctrl + F9**
2. Wait approximately **45 minutes**
3. Watch the progress in the output

---

## ✅ Step 4.5: Check Results

When training finishes, you should see:

```
✅ TRAINING COMPLETE
📊 EVALUATION RESULTS
--------------------------
Accuracy:  0.95+
Precision: 0.94+
F1 Score:  0.94+

✅ ONNX model exported to: /content/drive/MyDrive/models/image_detector.onnx
```

🎉 **Your image detector is trained!**

---

# PHASE 5: TRAIN AUDIO DETECTOR

## ✅ Step 5.1: Open Audio Training Notebook

1. Go to Google Drive → `notebooks` folder
2. **Right-click** `train_audio_detector.ipynb`
3. Select: **Open with** → **Google Colaboratory**

---

## ✅ Step 5.2: Enable GPU

1. **Runtime** → **Change runtime type**
2. Select: **T4 GPU**
3. Click **Save**

---

## ✅ Step 5.3: Update Dataset Path

Find and update the configuration:

```python
DATASET_PATH = "/content/drive/MyDrive/datasets/audio_detection/LA"
```

---

## ✅ Step 5.4: Run All & Wait

1. **Runtime** → **Run all**
2. Wait **~30 minutes**
3. Check for success message

---

# PHASE 6: TRAIN VIDEO DETECTOR

## ✅ Step 6.1: Open Video Training Notebook

1. Go to Google Drive → `notebooks` folder
2. **Right-click** `train_video_detector.ipynb`
3. Select: **Open with** → **Google Colaboratory**

---

## ✅ Step 6.2: Enable GPU

1. **Runtime** → **Change runtime type**
2. Select: **T4 GPU**
3. Click **Save**

---

## ✅ Step 6.3: Update Dataset Path

```python
DATASET_PATH = "/content/drive/MyDrive/datasets/video_detection"
```

---

## ✅ Step 6.4: Run All & Wait

1. **Runtime** → **Run all**
2. Wait **~60 minutes**
3. Check for success message

---

# PHASE 7: DEPLOY TO YOUR APP

## ✅ Step 7.1: Download Trained Models

1. Go to **Google Drive** → `models` folder
2. You should see files like:
   - `image_detector.onnx`
   - `image_detector_quantized.onnx`
   - `audio_detector.onnx`
   - `video_detector.onnx`
3. **Download the `_quantized` versions** (smaller & faster)
   - Right-click → Download

---

## ✅ Step 7.2: Copy to Project

1. Open File Explorer on your computer
2. Go to: `D:\ccp-phase-1\onnx_models\`
3. Copy the downloaded `.onnx` files here
4. **Rename** them (remove `_quantized` from names):

```
📁 onnx_models
├── 📄 image_detector.onnx
├── 📄 audio_detector.onnx
└── 📄 video_detector.onnx
```

---

## ✅ Step 7.3: Install Dependencies

1. Open **Command Prompt** (search "cmd" in Windows)
2. Type these commands:

```bash
cd D:\ccp-phase-1\backend-js
```

```bash
npm install sharp
```

Wait for installation to complete.

---

## ✅ Step 7.4: Start Your App

```bash
npm run start:dev
```

You should see:
```
✅ Image detector loaded: image_detector.onnx
✅ Audio detector loaded: audio_detector.onnx
✅ Video detector loaded: video_detector.onnx
```

---

# 🎉 DONE!

Your deepfake detection is now running!

---

# 🆘 COMMON PROBLEMS

| Problem | Solution |
|---------|----------|
| "GPU not available" | Runtime → Change runtime type → T4 GPU |
| "Out of memory" | Change `BATCH_SIZE = 16` to `BATCH_SIZE = 8` |
| "File not found" | Double-check your folder paths |
| "Session disconnected" | Reconnect and run cells again |
| Models not loading | Make sure `.onnx` files are in `onnx_models/` |

---

# ✅ PROGRESS CHECKLIST

Check off each step as you complete it:

**Phase 1: Accounts**
- [ ] Created Kaggle account
- [ ] Downloaded kaggle.json

**Phase 2: Google Drive**
- [ ] Created datasets folder
- [ ] Created models folder
- [ ] Created notebooks folder
- [ ] Uploaded kaggle.json
- [ ] Uploaded 3 notebook files

**Phase 3: Datasets**
- [ ] Downloaded image dataset
- [ ] Downloaded audio dataset
- [ ] Downloaded video dataset

**Phase 4-6: Training**
- [ ] Trained image detector
- [ ] Trained audio detector
- [ ] Trained video detector

**Phase 7: Deployment**
- [ ] Downloaded .onnx files
- [ ] Copied to onnx_models folder
- [ ] Installed npm dependencies
- [ ] Started backend successfully

---

**Questions?** Just ask! 🙂
