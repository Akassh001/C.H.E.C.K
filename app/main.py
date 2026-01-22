
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from datetime import datetime
import logging
import json

# Detectors
from app.detectors.malign_scorer import MalignScorer
from app.detectors.fact_checker import FactChecker
from app.detectors.ai_detector import AIDetector
from app.detectors.classifier import ThreatClassifier
from app.detectors.entity_extractor import EntityExtractor  # <--- NEW
from app.detectors.emotion import EmotionDetector

# Database
# Mapping store_message_scan to save_scan_result to match expectation
from database import init_db, store_message_scan as save_scan_result, save_feedback

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------
# 1. App Instance
# ---------------------------------------------------------
app = FastAPI(title="C.H.E.C.K. API", version="2.2")

# ---------------------------------------------------------
# 1.5 CORS Configuration
# ---------------------------------------------------------
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow ALL for debugging (prevents CORS issues)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------
# 2. Agent Loading (Global)
# ---------------------------------------------------------
malign_agent = None
fact_agent = None
ai_agent = None
classifier = None
entity_extractor = None  # <--- NEW
emotion_detector = None

@app.on_event("startup")
async def startup_event():
    global malign_agent, fact_agent, ai_agent, classifier, entity_extractor, emotion_detector
    logger.info("🟢 API Startup: Initializing DB and Agents...")
    
    # Init DB
    init_db()
    
    # Init Agents
    try:
        malign_agent = MalignScorer()
        fact_agent = FactChecker()
        ai_agent = AIDetector()
        classifier = ThreatClassifier()
        entity_extractor = EntityExtractor() # <--- NEW
        emotion_detector = EmotionDetector()
        logger.info("✅ All Agents & Classifier & Extractor Loaded Successfully.")
    except Exception as e:
        logger.error(f"❌ Error loading agents: {e}")
        # We allow startup to continue, but agents might be broken

# ---------------------------------------------------------
# 3. Request Models
# ---------------------------------------------------------
class ScanRequest(BaseModel):
    text: str
    channel: str = "unknown"
    username: str = "anonymous"

class FeedbackRequest(BaseModel):  # <--- NEW
    message_id: int
    actual_label: str  # e.g., "Safe", "Scam", "Hate"
    notes: str = ""

# ---------------------------------------------------------
# 4. Smart Risk Logic
# ---------------------------------------------------------
def calculate_risk_smart(malign_score: float, fact_score: float, ai_score: float, text: str) -> float:
    # Normalize inputs
    norm_malign = malign_score / 100.0  # 0-100 -> 0.0-1.0
    inv_fact = 1.0 - fact_score         # Trust Score -> Fake Probability
    norm_ai = ai_score                  # 0.0-1.0
    
    text_lower = text.lower()
    
    # Rule 1: High Violence/Hate -> Critical
    if norm_malign > 0.8:
        return 0.95
    
    # Rule 2: Scams (Low Fact + Scam Keywords)
    scam_keywords = ["free", "click", "claim", "won", "prize", "urgent", "password", "bank", "verify", "gift", "limited"]
    is_scam_context = any(word in text_lower for word in scam_keywords)
    if fact_score < 0.15 and is_scam_context:
        return 0.85
    
    # Rule 3: AI Propaganda (High AI Prob + Low Fact)
    if norm_ai > 0.8 and fact_score < 0.3:
        return 0.75
    
    # Rule 4: Weighted Average (Fallback)
    # Malign (50%), Fact (30%), AI (20%)
    base_risk = (norm_malign * 0.5) + (inv_fact * 0.3) + (norm_ai * 0.2)
    
    return round(min(base_risk, 1.0), 2)

def get_verdict(risk_score: float) -> str:
    if risk_score >= 0.90: return "CRITICAL THREAT 🚨"
    if risk_score >= 0.75: return "High Risk ⚠️"
    if risk_score >= 0.40: return "Medium Risk 🔸"
    return "Low Risk (Safe) ✅"

# ---------------------------------------------------------
# 5. Endpoints
# ---------------------------------------------------------
@app.post("/scan")
async def scan_message(request: ScanRequest):
    start_time = datetime.now()
    
    try:
        # Check if agents are loaded
        if not all([malign_agent, fact_agent, ai_agent, classifier, entity_extractor, emotion_detector]):
            raise HTTPException(status_code=503, detail="Agents are not fully initialized.")

        # 1. Run Agents
        m_score = malign_agent.score(request.text)
        f_score = fact_agent.check(request.text)
        a_score = ai_agent.predict(request.text)
        
        # 2. Calculate Risk
        final_risk = calculate_risk_smart(m_score, f_score, a_score, request.text)
        verdict = get_verdict(final_risk)
        
        # --- FLASH OVERRIDE CHECK (New) ---
        try:
            with open("config.json", "r") as f:
                config = json.load(f)
                keywords = config.get("keywords", [])
                for kw in keywords:
                    if kw.lower() in request.text.lower():
                        final_risk = 1.0
                        verdict = "⚡ FLASH OVERRIDE"
                        logger.warning(f"Flash Override triggered by keyword: {kw}")
                        break
        except Exception as e:
            logger.error(f"Config Override Error: {e}")
        # ----------------------------------
        
        # 3. Categorize Threat & Extract Entities & Emotions (NEW)
        category = classifier.categorize(request.text, final_risk)
        topics = classifier.get_related_topics(request.text)
        
        # Entity Extraction
        entity_result = entity_extractor.extract(request.text)
        entities = entity_result.get("all", [])

        # Emotion Detection
        emotions = emotion_detector.detect(request.text)

        process_time = (datetime.now() - start_time).total_seconds()
        
        # 4. Construct Result
        result_data = {
            "risk_score": final_risk,
            "verdict": verdict,
            "category": category,
            "topics": topics,
            "entities": entities,
            "emotions": emotions, # <--- NEW field
            "details": {
                "malign_score": m_score,
                "fact_score": f_score,
                "ai_score": a_score,
                "entity_map": entity_result.get("categorized", {}) # Optional details
            },
            "process_time": process_time
        }
        
        # 5. Save to DB
        msg_id = save_scan_result(request.channel, request.text, result_data)
        result_data["message_id"] = msg_id
        
        logger.info(f"Scan {request.channel}: Risk={final_risk:.2f} ({category})")
        
        return result_data

    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        logger.error(f"Scan Endpoint Error: {error_details}")
        raise HTTPException(status_code=500, detail=error_details)

        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------------
# 6. Dashboard Endpoints (New)
# ---------------------------------------------------------
from database import get_messages_stats, get_all_scans_text

@app.get("/api/stats")
async def get_dashboard_stats():
    """Global dashboard statistics"""
    try:
        stats = get_messages_stats()
        return stats
    except Exception as e:
        logger.error(f"Stats Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/recent")
async def get_recent_scans():
    """Recent 100 scans for the live feed"""
    try:
        all_scans = get_all_scans_text()
        return all_scans[:100]  # Limit to 100 most recent
    except Exception as e:
        logger.error(f"Recent Scans Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ---------------------------------------------------------
# 6.5 Threat Map Endpoint
# ---------------------------------------------------------
import re
import random
import requests

@app.get("/api/geo")
async def get_geo_threats():
    """Extract IPs from messages and return geolocation arcs"""
    try:
        scans = get_all_scans_text()
        recent_msgs = [s['message'] for s in scans[:50]] # Last 50 messages
        
        ip_pattern = re.compile(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b')
        found_ips = set()
        
        for msg in recent_msgs:
            if msg:
                ips = ip_pattern.findall(msg)
                for ip in ips:
                    found_ips.add(ip)
        
        # Add a fake IP if none found to demonstrate visual
        if not found_ips:
            found_ips.add("8.8.8.8") 
            
        arcs = []
        # Home Base (DC)
        home = [-77.0369, 38.9072]
        
        for ip in list(found_ips)[:10]: # Limit to 10
            try:
                # Use a timeout to prevent hanging
                r = requests.get(f"http://ip-api.com/json/{ip}", timeout=1)
                if r.status_code == 200:
                    data = r.json()
                    if data.get('status') == 'success':
                        arcs.append({
                            "source": home,
                            "target": [data.get('lon'), data.get('lat')],
                            "ip": ip,
                            "country": data.get('countryCode', 'UNK')
                        })
            except:
                pass
                
        # If still empty (API fail or no IPs), add simulated data
        if not arcs:
             for _ in range(5):
                arcs.append({
                    "source": home,
                    "target": [random.uniform(-100, 100), random.uniform(-50, 50)],
                    "ip": "SIMULATED_THREAT",
                    "country": "XX"
                })

        return arcs
    except Exception as e:
        logger.error(f"Geo Error: {e}")
        return []

# ---------------------------------------------------------
# 7. Authentication (Ported from auth.py)
# ---------------------------------------------------------
import os
import requests
from pydantic import BaseModel

class LoginRequest(BaseModel):
    username: str
    password: str

def authenticate_firebase_logic(email, password, api_key):
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={api_key}"
    payload = {
        "email": email,
        "password": password,
        "returnSecureToken": True
    }
    try:
        response = requests.post(url, json=payload)
        data = response.json()
        if response.status_code == 200:
            return True, data
        else:
            return False, data.get('error', {}).get('message', 'UNKNOWN_ERROR')
    except Exception as e:
        return False, str(e)

@app.post("/api/auth/login")
async def login(creds: LoginRequest):
    print(f"LOGIN DEBUG: Received username='{creds.username}', password='{creds.password}'")
    # Demo backdoor
    if creds.username.strip().lower() == "demo" and creds.password == "demo":
        return {"status": "success", "token": "demo-token", "email": "demo@check.io"}

    api_key = os.getenv("FIREBASE_API_KEY", "")
    if not api_key:
        # Fallback to local DB auth
        from database import verify_user
        if verify_user(creds.username, creds.password):
             return {"status": "success", "token": "local-token", "username": creds.username}
        raise HTTPException(status_code=503, detail="Auth Gateway Offline & Local Auth Failed")

    success, data = authenticate_firebase_logic(creds.username, creds.password, api_key)
    if success:
        return {"status": "success", "token": data.get('idToken'), "email": data.get('email')}
    else:
        raise HTTPException(status_code=401, detail=f"Authentication Failed: {data}")

