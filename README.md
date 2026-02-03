# C.H.E.C.K. - Content Hazard Evaluation and Cognitive Knowledge System

<div align="center">

![Version](https://img.shields.io/badge/version-3.0.0-blue)
![License](https://img.shields.io/badge/license-UNLICENSED-red)
![Node](https://img.shields.io/badge/node-18%2B-green)
![Python](https://img.shields.io/badge/python-3.11%2B-yellow)

**A real-time threat intelligence and misinformation detection platform that monitors social media channels, analyzes content using AI/ML models, and provides a comprehensive dashboard for threat visualization.**

</div>

---

## 🏗️ High-Level Architecture

```mermaid
graph TB
    subgraph "Data Collection Layer"
        TW[Telegram Worker]
        XW[X/Twitter Worker]
        RW[Reddit Worker]
        BW[Bluesky Worker]
        DW[Discord Worker]
    end
    
    subgraph "Backend - NestJS"
        API[REST API]
        WS[WebSocket Gateway]
        TS[ThreatService]
        HS[HazardService]
        OS[OracleService]
    end
    
    subgraph "AI/ML Layer"
        ONNX[ONNX Runtime]
        TA[Threat Agent Model]
        FA[Fact Agent Model]
        AA[AI Agent Model]
        LLM[LLM Detector]
        MIS[Misinfo Detector]
    end
    
    subgraph "Database"
        SB[(Supabase PostgreSQL)]
    end
    
    subgraph "Frontend - React/Vite"
        DASH[Dashboard]
        ANAL[Analysis Page]
        FOR[Forensics Page]
        GRAPH[Graph Visualization]
        MAP[Geo Map]
    end
    
    TW & XW & RW & BW & DW --> API
    API --> TS
    TS --> ONNX
    ONNX --> TA & FA & AA & LLM & MIS
    TS --> SB
    WS --> DASH
    API --> DASH & ANAL & FOR & GRAPH & MAP
```

---

## 📁 Project Structure

```
ccp-phase-1/
├── backend-js/              # NestJS Backend (TypeScript)
│   ├── src/
│   │   ├── app.controller.ts    # Main API routes (50+ endpoints)
│   │   ├── app.module.ts        # NestJS module configuration
│   │   ├── main.ts              # Application entry point
│   │   ├── controllers/         # Additional controllers
│   │   ├── entities/            # Database entities
│   │   ├── hazard/              # PRECOG hazard assessment module
│   │   ├── oracle/              # Voice command processing module
│   │   └── services/            # Core services
│   │       ├── detectors/       # AI detection services (13 files)
│   │       ├── onnx.service.ts  # ONNX model inference
│   │       ├── threat.service.ts # Main threat analysis
│   │       ├── supabase.service.ts # Database operations
│   │       └── ...
│   ├── supabase_schema.sql      # Database schema
│   └── package.json
│
├── frontend/                # React + Vite Frontend
│   ├── src/
│   │   ├── pages/               # 8 main pages
│   │   ├── components/          # UI components (30+)
│   │   ├── api/                 # API client
│   │   └── styles/
│   ├── tailwind.config.js
│   └── package.json
│
├── workers/                 # Social Media Data Collectors (Python)
│   ├── telegram_worker.py
│   ├── x_worker.py
│   ├── reddit_worker.py
│   ├── bluesky_worker.py
│   └── discord_worker.py
│
├── onnx_models/             # Pre-trained ONNX Models (~2.5GB)
│   ├── threat_agent.onnx + tokenizer
│   ├── fact_agent.onnx + tokenizer
│   ├── ai_agent.onnx + tokenizer
│   ├── llm_detector.onnx + tokenizer
│   ├── misinfo_detector.onnx + tokenizer
│   ├── clip_image.onnx
│   └── whisper_small.onnx
│
├── models/                  # PyTorch model weights (for training)
├── notebooks/               # Jupyter notebooks for training
├── datasets/                # Training datasets
└── pyproject.toml           # Python dependencies (Poetry)
```

---

## 🔧 Backend (NestJS/TypeScript)

### Technology Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| NestJS | 10.x | Backend framework |
| TypeScript | 5.1.x | Type-safe JavaScript |
| ONNX Runtime | 1.16.x | Neural network inference |
| @xenova/transformers | 2.17.x | HuggingFace tokenizers |
| Supabase JS | 2.90.x | Database client |
| Socket.IO | 4.7.x | Real-time WebSocket |
| Google Generative AI | 0.24.x | AI capabilities |
| Axios | 1.6.x | HTTP client |
| Cheerio | 1.0.x | Web scraping |

### Core Services

#### 1. ThreatService - Main Analysis Pipeline

The heart of the system. Combines multiple AI models with heuristic analysis:

```
Analysis Pipeline Steps:
1. Check if ONNX models are loaded
2. Run Threat Agent (threat detection)
3. Run Fact Agent (misinformation detection)  
4. Run AI Agent (AI-generated content detection)
5. Apply heuristic keyword boosting
6. Run LLM Detector & Misinfo Detector
7. Calculate combined risk score
8. Extract emotions, entities, and topics
```

**Output Structure:**
```typescript
interface AnalysisResult {
  text: string;
  threat_detected: boolean;
  risk_score: number;          // 0.0 - 1.0
  verdict: string;             // "Safe" | "Low Risk" | "Moderate Risk" | "High Risk" | "CRITICAL THREAT"
  model: string;               // Model used for analysis
  category: string;            // Violence, Scam, Propaganda, etc.
  details: {
    threat_score: number;
    fact_score: number;
    ai_score: number;
    llm_score: number;
    misinfo_score: number;
  };
  emotions: Record<string, number>;
  entities: { all: string[]; categorized: Record<string, string[]> };
  extracted: { ips: string[]; urls: string[]; emails: string[] };
}
```

#### 2. OnnxService - Neural Network Inference

Loads and runs ONNX models for inference:
- Uses `onnxruntime-node` for model execution
- Supports HuggingFace tokenizers via `@xenova/transformers`
- Falls back to basic BERT tokenization if HuggingFace fails

#### 3. HazardService - PRECOG Assessment

Two-tier threat assessment:
- **Tier 1 (Instant):** <10ms keyword-based heuristics
- **Tier 2 (Deep):** ~500ms-2s transformer-based analysis

```typescript
interface HazardResult {
  grade: 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';
  confidence: number;
  summary: string;
  viral_prediction: number[];  // 48-hour spread prediction
  psych_vector: { fear, urgency, anger, manipulation };
}
```

#### 4. OracleService - Voice Commands

Processes voice commands for the command center:
- "status report" → System status
- "defcon 1" → Critical threat activation
- "lockdown" → Security protocol initiation

### Detector Services (13 Specialized Detectors)

| Service | Purpose |
|---------|---------|
| `ClassifierService` | Categorizes threat types |
| `EmotionService` | Detects emotional content |
| `EntityService` | Extracts named entities, IPs, URLs, emails |
| `ProsecutorService` | Legal analysis perspective |
| `JudgeService` | Verdict determination |
| `ProfilerService` | User behavior profiling |
| `LLMDetectorService` | Detects AI-generated text |
| `MisinfoDetectorService` | Detects misinformation |
| `StylometryService` | Writing style analysis |
| `ONNXImageDetector` | Image manipulation detection |
| `ONNXAudioDetector` | Audio analysis |
| `ONNXVideoDetector` | Video content analysis |

### API Endpoints (50+ Routes)

**Core Analysis:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/scan` | Full message analysis |
| GET | `/api/analyze?text=...` | Quick analysis |
| POST | `/api/scan/image` | Image analysis (base64) |
| POST | `/api/scan/audio` | Audio analysis |
| POST | `/api/scan/video` | Video analysis |

**Dashboard Data:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stats` | Dashboard statistics |
| GET | `/api/recent` | Recent scan results |
| GET | `/api/alerts` | High-priority alerts |
| GET | `/api/analytics/timeline` | Hourly scan timeline |

**Network Analytics:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/entity-network` | Entity relationship graph |
| GET | `/api/analytics/entity-search` | Search entities |
| GET | `/api/analytics/entity-path` | Find path between entities |
| GET | `/api/analytics/network-communities` | Community detection |

**Worker Control:**
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workers/status` | All workers status |
| POST | `/api/workers/:type/start` | Start specific worker |
| POST | `/api/workers/:type/stop` | Stop specific worker |

---

## 🎨 Frontend (React + Vite)

### Technology Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.3.x | UI framework |
| Vite | 7.2.x | Build tool |
| TailwindCSS | 3.4.x | Styling |
| Framer Motion | 12.26.x | Animations |
| Three.js | 0.182.x | 3D graphics |
| react-force-graph-3d | 1.29.x | 3D network graphs |
| react-globe.gl | 2.37.x | 3D globe visualization |
| Socket.IO Client | 4.7.x | Real-time updates |
| Lucide React | 0.562.x | Icons |

### Pages

| Page | File | Purpose |
|------|------|---------|
| **Dashboard** | `Dashboard.jsx` | Command center with metrics, live feed, entity network |
| **Analysis** | `AnalysisPage.jsx` | Manual text/file analysis interface |
| **Forensics** | `ForensicsPage.jsx` | Deep forensics and neural nexus visualization |
| **Graph** | `GraphPage.jsx` | 3D entity relationship graph |
| **Map** | `MapPage.jsx` | Global threat visualization on 3D globe |
| **Settings** | `SettingsPage.jsx` | System configuration |
| **Training** | `TrainingPage.jsx` | Model training interface |
| **Login** | `LoginPage.jsx` | Authentication |

### Key Components

- **Dashboard Components:** `LiveLog`, `LiveTicker`, `EntityNetworkGraph`, `SourceBreakdownChart`, `DarkWebMonitor`, `HyperCubeRiskNexus`, `ClockWidget`, `PredictiveHorizon`
- **Visual Effects:** `NeuralBackground`, `CyberParticles`, `ShootingStars`, `HolographicOverlay`, `BootSequence`
- **Voice Interface:** `OracleInterface` - Voice command input

---

## 🐍 Workers (Python)

Social media data collectors using platform-specific APIs:

### Telegram Worker

```python
# Uses Telethon library
# Features:
- Real-time message streaming
- Historical message backfill
- Dynamic channel subscription
- Auto-reconnection
```

### All Workers

| Worker | Library | Env Variables |
|--------|---------|---------------|
| Telegram | Telethon | `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, `TELEGRAM_PHONE` |
| X (Twitter) | Tweepy | `TWITTER_API_*` |
| Reddit | PRAW | `REDDIT_CLIENT_*` |
| Bluesky | AT Protocol | `BLUESKY_*` |
| Discord | discord.py | `DISCORD_TOKEN` |

---

## 🗄️ Database Schema (Supabase PostgreSQL)

### Tables

```sql
-- Raw messages from all sources
messages (
  id UUID PRIMARY KEY,
  channel TEXT,
  message TEXT,
  source_type TEXT,  -- telegram, rss, web, manual
  metadata JSONB,
  timestamp TIMESTAMPTZ
)

-- Analysis results
scans (
  id UUID PRIMARY KEY,
  message_id UUID REFERENCES messages,
  risk_score REAL,
  verdict TEXT,
  category TEXT,
  emotions JSONB,
  entities JSONB,
  topics TEXT[],
  legal_analysis JSONB,
  ai_response JSONB,
  model_used TEXT,
  processing_time_ms INTEGER
)

-- Monitored channels
channels (
  id UUID PRIMARY KEY,
  name TEXT,
  type TEXT,  -- telegram, rss, web
  enabled BOOLEAN,
  last_sync TIMESTAMPTZ,
  message_count INTEGER
)

-- User feedback for model improvement
feedback (
  id UUID PRIMARY KEY,
  scan_id UUID REFERENCES scans,
  user_id UUID,
  original_verdict TEXT,
  correct_verdict TEXT,
  is_correct BOOLEAN,
  notes TEXT
)

-- High-priority alerts
alerts (
  id UUID PRIMARY KEY,
  scan_id UUID REFERENCES scans,
  severity TEXT,  -- critical, high, medium
  message TEXT,
  acknowledged BOOLEAN
)
```

---

## 🧠 AI/ML Models

### ONNX Models (~2.5GB total)

| Model | Size | Purpose |
|-------|------|---------|
| `threat_agent.onnx` | ~268MB | Threat/harmful content detection |
| `fact_agent.onnx` | ~268MB | Misinformation detection |
| `ai_agent.onnx` | ~268MB | AI-generated content detection |
| `llm_detector.onnx` | ~568MB | LLM-specific detection |
| `misinfo_detector.onnx` | ~568MB | Misinformation classification |
| `clip_image.onnx` | ~606MB | Image analysis (CLIP) |
| `whisper_small.onnx` | ~353MB | Audio transcription |

### Model Training

Training notebooks are in `/notebooks/`:
- `CHECK_Model_Training.ipynb` - Main training notebook
- `train_image_detector.ipynb` - Image model training
- `train_audio_detector.ipynb` - Audio model training
- `train_video_detector.ipynb` - Video model training

---

## 🚀 Quick Start

### Prerequisites

```bash
# Node.js 18+ (for backend and frontend)
# Python 3.11+ (for workers)
# Poetry (for Python dependency management)
```

### 1. Backend Setup

```bash
cd backend-js

# Install Node.js dependencies
npm install

# Create .env file with:
# SUPABASE_URL=your_supabase_url
# SUPABASE_ANON_KEY=your_anon_key

# Start development server
npm run start:dev
```

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env with:
# VITE_API_URL=http://localhost:3000/api

# Start development server
npm run dev
```

### 3. Workers Setup

```bash
# Install Python dependencies
poetry install

# Set environment variables for each platform
# Start a worker
cd workers
python telegram_worker.py
```

### 4. Database Setup

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Run `backend-js/supabase_schema.sql` in SQL Editor

---

## 🔄 Data Flow

```
1. Social Media Message
        ↓
2. Worker captures message
        ↓
3. POST /api/scan { text, channel, metadata }
        ↓
4. ThreatService.analyze()
   ├── ONNX Threat Agent → threat_score
   ├── ONNX Fact Agent → fact_score (inverted misinfo)
   ├── ONNX AI Agent → ai_score
   ├── LLM Detector → llm_score
   ├── Misinfo Detector → misinfo_score
   ├── Heuristic Keyword Boost
   └── Entity/Emotion/Topic Extraction
        ↓
5. Calculate risk_score = threat*0.5 + (1-fact)*0.3 + ai*0.2
        ↓
6. Determine verdict (Safe → CRITICAL THREAT)
        ↓
7. Save to Supabase (messages + scans tables)
        ↓
8. Emit via WebSocket to Dashboard
        ↓
9. Frontend displays in LiveLog, updates metrics
```

---

## 🔑 Environment Variables

### Backend (`backend-js/.env`)

```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJxxxx
GEMINI_API_KEY=AIzaxxxx  # Optional for advanced AI features
```

### Workers (`.env` in root)

```env
# Telegram
TELEGRAM_API_ID=12345678
TELEGRAM_API_HASH=abcdef123456
TELEGRAM_PHONE=+1234567890

# X/Twitter
TWITTER_API_KEY=xxx
TWITTER_API_SECRET=xxx
TWITTER_ACCESS_TOKEN=xxx
TWITTER_ACCESS_SECRET=xxx

# Reddit
REDDIT_CLIENT_ID=xxx
REDDIT_CLIENT_SECRET=xxx
REDDIT_USERNAME=xxx
REDDIT_PASSWORD=xxx

# Discord
DISCORD_TOKEN=xxx

# Bluesky
BLUESKY_HANDLE=xxx
BLUESKY_PASSWORD=xxx
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:3000/api
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJxxxx
```

---

## 📋 Configuration Files

| File | Purpose |
|------|---------|
| `system_config.json` | Runtime configuration (channels, settings) |
| `backend-js/.env` | Backend secrets (Supabase, API keys) |
| `frontend/.env` | Frontend config (API URL) |
| `.env` (root) | Worker credentials |

---

## 📊 Dashboard Features

- **Traffic Flow:** Total messages ingested
- **Analysis Output:** Total scans completed
- **Active Threats:** Critical detections
- **Network Risk Gauge:** Overall risk level
- **Live Intelligence Feed:** Real-time scan results
- **Entity Network Graph:** 3D relationship visualization
- **Dark Web Monitor:** External threat intelligence
- **Predictive Horizon:** Threat predictions

---

## 🎯 Cloning This Project

1. **Clone the repository**
2. **Download ONNX models** (~2.5GB) - See `/onnx_models/DOWNLOAD_GUIDE.md`
3. **Set up Supabase** - Create project and run schema SQL
4. **Configure environment variables** for all components
5. **Install dependencies:**
   ```bash
   # Backend
   cd backend-js && npm install
   
   # Frontend
   cd frontend && npm install
   
   # Workers
   poetry install
   ```
6. **Start services:**
   ```bash
   # Terminal 1 - Backend
   cd backend-js && npm run start:dev
   
   # Terminal 2 - Frontend
   cd frontend && npm run dev
   
   # Terminal 3 - Worker(s)
   python workers/telegram_worker.py
   ```

---

## 📜 License

UNLICENSED - Private Project

---

<div align="center">
<b>C.H.E.C.K.</b> - Protecting the digital landscape with AI-powered threat intelligence
</div>
