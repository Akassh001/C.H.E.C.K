# C.H.E.C.K. Project Overview

## 🛡️ What is C.H.E.C.K.?

**C.H.E.C.K.** (Channel Malign Detector) is an automated threat monitoring system that:
- Monitors Telegram channels and RSS feeds in real-time
- Analyzes messages for potentially malicious or misleading content
- Calculates risk scores and Channel Malign Index (CMI) for each channel
- Provides a modern dashboard for visualization and analysis

---

## 🏗️ Architecture Overview

The project consists of **3 main components**:

```
┌─────────────────┐
│  Telegram Worker│  ← Data Collection Layer
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  FastAPI Server │  ← Backend API (Analysis Engine)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   SQLite DB     │  ← Data Storage
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Streamlit UI    │  ← Frontend Dashboard
└─────────────────┘
```

---

## 🔧 Backend Components

### 1. **FastAPI Server** (`app/main.py`)
**Purpose**: REST API that analyzes text for malicious content

**What it does**:
- Receives text messages via HTTP POST requests
- Analyzes content and calculates risk scores (0.0 - 1.0)
- Returns verdicts: HIGH, MEDIUM, or LOW risk
- Currently uses a simple demo algorithm (length-based)
- Ready for integration with advanced detectors

**Endpoints**:
- `GET /` - Health check
- `POST /scan` - Analyze text and return risk score

**Example Request**:
```json
POST http://localhost:8000/scan
{
  "text": "This is a suspicious message...",
  "channel": "@example_channel"
}
```

**Example Response**:
```json
{
  "risk_score": 0.75,
  "verdict": "HIGH"
}
```

**Current Status**: 
- ✅ Basic functionality working
- ⚠️ Uses placeholder detection algorithm
- 📦 Detector modules exist but not integrated yet

---

### 2. **Telegram Worker** (`telegram_worker.py`)
**Purpose**: Real-time data collection from Telegram channels and RSS feeds

**What it does**:
1. **Connects to Telegram** using Telethon library
2. **Monitors channels** in real-time for new messages
3. **Fetches RSS feeds** (BBC World, etc.)
4. **Sends messages** to FastAPI for analysis
5. **Stores results** in SQLite database
6. **Backfills history** - fetches last 50 messages per channel on startup

**Key Features**:
- Real-time message monitoring
- Automatic backfill of recent messages
- RSS feed integration
- Error handling for rate limits and connection issues
- Comprehensive logging

**Workflow**:
```
1. Start worker → Connect to Telegram
2. Verify channel access
3. Fetch RSS feeds → Send to API
4. Backfill recent messages → Send to API
5. Listen for new messages → Send to API in real-time
6. Store all results in database
```

**Configuration** (via `.env`):
- `TELEGRAM_API_ID` - Telegram API credentials
- `TELEGRAM_API_HASH` - Telegram API hash
- `TELEGRAM_CHANNELS` - Comma-separated list of channels to monitor
- `FASTAPI_URL` - URL of the FastAPI server

---

### 3. **Database Layer** (`database.py`)
**Purpose**: Data persistence and CMI calculation

**Database Schema**:

**`messages` table**:
- `id` - Primary key
- `channel` - Channel name/username
- `message` - Message text
- `timestamp` - When message was received

**`scans` table**:
- `id` - Primary key
- `message_id` - Foreign key to messages
- `risk_score` - Calculated risk (0.0 - 1.0)
- `verdict` - HIGH/MEDIUM/LOW
- `ai_response` - Full JSON response from API

**Key Functions**:
- `init_db()` - Creates tables if they don't exist
- `store_message_scan()` - Saves message and scan results
- `calculate_cmi()` - Calculates Channel Malign Index
- `get_channel_rankings()` - Returns top channels by CMI

**CMI Calculation** (Channel Malign Index):
```
CMI = 0.4 × critical_rate 
    + 0.3 × phrase_reuse 
    + 0.2 × target_diversity 
    + 0.1 × volatility
```

Where:
- **critical_rate**: % of messages with risk_score > 0.7
- **phrase_reuse**: Repetition patterns (1 - unique ratio)
- **target_diversity**: Variety of verdicts
- **volatility**: Standard deviation of risk scores

---

## 🎨 Frontend (Streamlit Dashboard)

### **Dashboard** (`dashboard.py`)
**Purpose**: Modern web-based UI for visualizing and analyzing data

**What it displays**:

1. **Header Section**
   - Gradient header with project branding
   - Modern glassmorphism design
   - Dark theme with vibrant accent colors

2. **Overview Metrics** (4 cards)
   - 📨 Total Messages - Count of all collected messages
   - 🔍 Scanned Messages - Number of analyzed messages
   - 📈 Average CMI - Mean Channel Malign Index
   - ⚠️ High Risk - Count of high-risk messages

3. **Channel Rankings**
   - Table showing all channels ranked by CMI
   - Bar chart visualization
   - Shows message count, CMI score, and critical percentage

4. **Riskiest Messages**
   - Top 20 highest risk messages
   - Shows channel, risk score, verdict, and message preview

5. **All Messages Table**
   - Searchable/filterable message list
   - Real-time filtering by risk score
   - Export functionality

**UI/UX Features**:
- 🎨 **Modern Dark Theme** with cyan/purple gradient accents
- 🌈 **Glassmorphism effects** - Translucent cards with blur
- 📊 **Interactive charts** - Bar charts for CMI visualization
- 🔍 **Advanced filtering** - Search, risk score slider, toggle filters
- 📥 **Data export** - Download filtered data as CSV
- ⚡ **Auto-refresh** - Optional 30-second auto-update
- 📱 **Responsive design** - Wide layout optimized for dashboards

**Color Scheme**:
- **Primary Background**: Dark navy (#0a0e27)
- **Card Background**: Dark slate (#1a2332)
- **Accent Colors**: Cyan (#00d4ff) and Purple (#7c3aed)
- **Gradients**: Purple-to-pink-to-cyan transitions
- **Status Colors**: Green (safe), Yellow (warning), Red (danger)

**Sidebar Features**:
- Auto-refresh toggle
- Risk score filter slider
- Show only risky messages toggle
- Project information

---

## 🔄 How Everything Works Together

### **Complete Data Flow**:

```
1. Telegram Worker starts
   ↓
2. Connects to Telegram API
   ↓
3. Fetches RSS feeds → Sends to FastAPI /scan
   ↓
4. Backfills recent messages → Sends to FastAPI /scan
   ↓
5. Listens for new messages → Sends to FastAPI /scan in real-time
   ↓
6. FastAPI analyzes each message
   ↓
7. Returns risk_score and verdict
   ↓
8. Worker stores in SQLite database
   ↓
9. Dashboard reads from database
   ↓
10. Displays metrics, charts, and tables
```

### **Example Scenario**:

1. **New message arrives** in monitored Telegram channel
2. **Telegram Worker** detects it via event handler
3. **Worker** extracts message text and channel name
4. **Worker** sends POST request to `http://localhost:8000/scan`
5. **FastAPI** receives request, analyzes text
6. **FastAPI** returns: `{"risk_score": 0.65, "verdict": "HIGH"}`
7. **Worker** stores message + scan result in database
8. **Dashboard** (on next refresh) shows new message in tables
9. **CMI** is recalculated for that channel
10. **Rankings** update automatically

---

## 📦 Detection Modules (Future Integration)

The project includes detector modules ready for integration:

1. **AI Detector** (`app/detectors/ai_detector.py`)
   - Detects AI-generated content
   - Uses word count and common AI phrases

2. **Fact Checker** (`app/detectors/fact_checker.py`)
   - Checks for trusted sources vs. malign keywords
   - Identifies scam indicators

3. **Malign Scorer** (`app/detectors/malign_scorer.py`)
   - Scores content based on keyword hits
   - Categorizes as medium or critical risk

**Note**: These are currently not integrated into the FastAPI endpoint but are ready to be added.

---

## 🚀 Running the Project

### **Start Backend**:
```bash
# Terminal 1: FastAPI Server
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### **Start Data Collector**:
```bash
# Terminal 2: Telegram Worker
python3 telegram_worker.py
```

### **Start Frontend**:
```bash
# Terminal 3: Dashboard
python3 -m streamlit run dashboard.py --server.port 8501
```

### **Access Points**:
- **Dashboard**: http://localhost:8501
- **API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

---

## 🎯 Key Concepts

### **Risk Score** (0.0 - 1.0)
- Measures how malicious/dangerous a message is
- 0.0 = Safe, 1.0 = Extremely dangerous
- Currently based on message length (demo)
- Ready for advanced ML/AI integration

### **Verdict**
- **HIGH**: Risk score > 0.5
- **MEDIUM**: Risk score 0.3 - 0.5
- **LOW**: Risk score < 0.3

### **CMI (Channel Malign Index)**
- Composite score for entire channels
- Combines multiple factors:
  - How many critical messages
  - Repetition patterns
  - Diversity of threats
  - Consistency of risk
- Higher CMI = More suspicious channel

---

## 📊 Technology Stack

**Backend**:
- FastAPI - Modern Python web framework
- SQLite - Lightweight database
- Telethon - Telegram client library
- Requests - HTTP client
- Feedparser - RSS feed parser

**Frontend**:
- Streamlit - Python-based web framework
- Pandas - Data manipulation
- Custom CSS - Modern styling

**Infrastructure**:
- Python 3.11+
- Poetry - Dependency management
- Environment variables - Configuration

---

## 🔮 Future Enhancements

1. **Integrate detector modules** into FastAPI
2. **Machine Learning models** for better detection
3. **Real-time alerts** for high-risk content
4. **Multi-language support**
5. **Advanced analytics** and trend analysis
6. **User authentication** for dashboard
7. **API rate limiting** and security
8. **Docker containerization**

---

## 📝 Summary

**C.H.E.C.K.** is a complete threat monitoring system with:
- **Backend**: FastAPI for analysis, Telegram Worker for data collection
- **Database**: SQLite for persistence and CMI calculation
- **Frontend**: Modern Streamlit dashboard with dark theme
- **Purpose**: Monitor and analyze potentially malicious content across channels

The system is production-ready for basic use and extensible for advanced threat detection capabilities.

