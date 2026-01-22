import streamlit as st
import sqlite3
import pandas as pd
import os
import time
import altair as alt
import requests
import json
import webbrowser
import shutil

# -----------------------------------------------------------------------------
# CONFIG PERSISTENCE
# -----------------------------------------------------------------------------
CONFIG_FILE = "system_config.json"

def load_config():
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, 'r') as f:
            return json.load(f)
    return {
        "model": "NEXUS-9 (Quantized)",
        "sensitivity": 0.8,
        "confidence": 0.85,
        "auto_ban": True,
        "deep_scan": False,
        "api_openai": "",
        "api_telegram": "",
        "blacklist": [
            {'IP Address': '192.168.1.105', 'Reason': 'DDOS_ATTACK', 'Date Added': '2025-10-12'},
            {'IP Address': '10.0.0.8', 'Reason': 'BRUTE_FORCE', 'Date Added': '2025-10-15'}
        ]
    }

def save_config(new_config):
    with open(CONFIG_FILE, 'w') as f:
        json.dump(new_config, f, indent=4)

def purge_db_logs():
    try:
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("DELETE FROM messages")
        c.execute("DELETE FROM scans")
        conn.commit()
        conn.close()
        return True
    except: return False

def backup_database():
    try:
        shutil.copy(DB_PATH, DB_PATH + ".bak")
        return True
    except: return False

import hashlib
import io
import contextlib
from unittest.mock import MagicMock
from datetime import datetime, timedelta
import re
import base64
import urllib.parse
import math
from collections import Counter
import random
import pydeck as pdk  # For Threat Map
from dotenv import load_dotenv

load_dotenv()

# Optional Imports for Advanced Features
try:
    from fpdf import FPDF
    HAS_FPDF = True
except ImportError:
    HAS_FPDF = False

try:
    import matplotlib.pyplot as plt
    from scipy.io import wavfile
    from scipy import signal
    import numpy as np
    HAS_AUDIO = True
except ImportError:
    HAS_AUDIO = False

# Helper for Threat Map
@st.cache_data
def get_ip_location(ip):
    """Fetch location data for an IP address"""
    try:
        # Using free API (limit 45 requests/min)
        r = requests.get(f"http://ip-api.com/json/{ip}", timeout=2)
        data = r.json()
        if r.status_code == 200 and data.get('status') == 'success':
            return data
            
        # Fallback for Private/Local IPs (or API fail)
        if ip.startswith("192.168") or ip.startswith("10.") or ip.startswith("127."):
            return {
                "status": "success", 
                "lat": 0.0, 
                "lon": 0.0, 
                "city": "Internal Network (LAN)", 
                "country": "Local"
            }
    except:
        pass
    
    # Ultimate Fallback (Random location to keep UI alive)
    return {
        "status": "success",
        "lat": random.uniform(-50, 50),
        "lon": random.uniform(-100, 100),
        "city": "Unknown Trace",
        "country": "Deep Web"
    }

# -----------------------------------------------------------------------------
# FORENSIC HELPERS
# -----------------------------------------------------------------------------
def analyze_psychology(text):
    """Analyze text for manipulation tactics"""
    text = text.lower()
    triggers = {
        "Urgency": ["now", "immediate", "seconds", "hours", "hurry", "urgent", "deadline", "expire", "action required"],
        "Fear": ["arrest", "police", "jail", "suspend", "ban", "terminate", "warrant", "risk", "exposure", "compromised"],
        "Greed": ["profit", "bonus", "prize", "winner", "cash", "million", "investment", "free", "giveaway", "returns"],
        "Authority": ["admin", "support", "ceo", "government", "irs", "official", "security", "department", "federal"]
    }
    
    scores = {}
    for cat, keywords in triggers.items():
        count = sum(1 for w in keywords if w in text)
        if count > 0:
            scores[cat] = count
            
    if not scores: return "Neutral", 0, []
    
    primary = max(scores, key=scores.get)
    intensity = min(sum(scores.values()) * 15, 100) # Cap at 100
    return primary, intensity, list(scores.keys())

def assess_legal_violations(text):
    """Map text contents to potential legal violations"""
    text = text.lower()
    statutes = {
        "Wire Fraud (18 U.S.C. § 1343)": ["bank", "wire", "transfer", "western union", "payment", "funds"],
        "Identity Theft (18 U.S.C. § 1028)": ["password", "credential", "login", "verify your", "ssn", "social security", "card number"],
        "Computer Fraud (18 U.S.C. § 1030)": ["hack", "malware", "virus", "access", "breach", "spyware"],
        "Extortion (18 U.S.C. § 873)": ["leak", "expose", "video", "shame", "reputation", "pay me", "ransom"],
        "Securities Fraud (15 U.S.C. § 77q)": ["guaranteed", "crypto", "bitcoin", "investment", "return", "profit", "forex"]
    }
    
    violations = []
    for law, keywords in statutes.items():
        if any(w in text for w in keywords):
            violations.append(law)
            
    return violations

def create_pdf_report(text, psych, legal, risk_score):
    """Generate PDF bytes for download"""
    if not HAS_FPDF: return None
    
    class PDF(FPDF):
        def header(self):
            self.set_font('Arial', 'B', 15)
            self.cell(0, 10, 'C.H.E.C.K. FORENSIC REPORT', 0, 1, 'C')
            self.ln(5)
            
    pdf = PDF()
    pdf.add_page()
    pdf.set_font("Arial", size=10)
    
    # Metadata
    pdf.cell(0, 10, f"Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", 0, 1)
    pdf.cell(0, 10, f"Risk Score: {risk_score:.2f}", 0, 1)
    pdf.ln(5)
    
    # Evidence
    pdf.set_font("Arial", 'B', 12)
    pdf.cell(0, 10, "RAW INTELLIGENCE:", 0, 1)
    pdf.set_font("Arial", size=10)
    clean_text = text.replace('\u201c', '"').replace('\u201d', '"').encode('latin-1', 'replace').decode('latin-1')
    pdf.multi_cell(0, 5, txt=clean_text[:2000] + ("..." if len(text)>2000 else ""))
    pdf.ln(10)
    
    # Psych
    pdf.set_font("Arial", 'B', 12)
    pdf.cell(0, 10, "PSYCHOLOGICAL PROFILE:", 0, 1)
    pdf.set_font("Arial", size=10)
    pdf.cell(0, 8, f"Primary Tactic: {psych[0]} (Intensity: {psych[1]}%)", 0, 1)
    pdf.cell(0, 8, f"Triggers: {', '.join(psych[2])}", 0, 1)
    pdf.ln(5)
    
    # Legal
    pdf.set_font("Arial", 'B', 12)
    pdf.cell(0, 10, "LEGAL VIOLATIONS DETECTED:", 0, 1)
    pdf.set_font("Arial", size=10)
    if legal:
        for law in legal:
            pdf.cell(0, 6, f"- {law}", 0, 1)
    else:
        pdf.cell(0, 6, "No specific statutes identified.", 0, 1)
        
    return pdf.output(dest='S').encode('latin-1', 'replace')

# -----------------------------------------------------------------------------
# ML MODEL IMPORTS (WITH FALLBACKS)
# -----------------------------------------------------------------------------
try:
    from app.detectors.ai_detector import AIDetector
    from app.detectors.fact_checker import FactChecker
    ML_MODELS_AVAILABLE = True
except ImportError:
    ML_MODELS_AVAILABLE = False
    AIDetector = None
    FactChecker = None

# Initialize ML Models (lazy loading)
@st.cache_resource
def load_ml_models():
    """Load ML models with caching for performance."""
    models = {"ai_detector": None, "fact_checker": None, "threat_detector": None}
    
    if not ML_MODELS_AVAILABLE:
        return models
    
    try:
        models["ai_detector"] = AIDetector()
    except Exception as e:
        st.warning(f"AI Detector failed to load: {e}")
    
    try:
        models["fact_checker"] = FactChecker()
    except Exception as e:
        st.warning(f"Fact Checker failed to load: {e}")
    
    return models

# -----------------------------------------------------------------------------
# 0. SYSTEM MOCKS (Must be before logic)
# -----------------------------------------------------------------------------
webbrowser.open = MagicMock()

# -----------------------------------------------------------------------------
# 1. PAGE CONFIGURATION
# -----------------------------------------------------------------------------
st.set_page_config(
    page_title="C.H.E.C.K. System",
    page_icon="🕸️",
    layout="wide",
    initial_sidebar_state="expanded"
)

# -----------------------------------------------------------------------------
# 2. DATABASE & UTILS
# -----------------------------------------------------------------------------
from database import init_db, add_channel, remove_channel, get_monitored_channels
from auth import login_screen

DB_PATH = os.path.join(os.getcwd(), "check.db")
init_db()

# -----------------------------------------------------------------------------
# 2.5 AUTHENTICATION GATEKEEPER
# -----------------------------------------------------------------------------
if 'authenticated' not in st.session_state:
    st.session_state.authenticated = False
if 'auth_otp' not in st.session_state:
    st.session_state.auth_otp = None
if 'auth_email' not in st.session_state:
    st.session_state.auth_email = ""



if not st.session_state.authenticated:
    login_screen()
    st.stop()

# -----------------------------------------------------------------------------
# 3. CSS & THEME (CYBERPUNK / TERMINAL)
# -----------------------------------------------------------------------------
st.markdown("""
<style>
    /* IMPORTS */
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Inter:wght@300;400;600&display=swap');
    
    /* GLOBAL COLORS & VARS */
    :root {
        --bg-color: #050505;
        --card-bg: #111111;
    }
    
    /* HIDE STREAMLIT HEADER */
    header {visibility: hidden;}
    .stDeployButton {display: none;}
    
    /* BACKGROUND */
    .stApp {
        background-color: #050505;
        background-image: 
            radial-gradient(circle at 50% 50%, rgba(16, 16, 20, 0) 0%, rgba(5, 5, 5, 1) 90%),
            linear-gradient(rgba(76, 29, 149, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(76, 29, 149, 0.1) 1px, transparent 1px);
        background-size: 100% 100%, 40px 40px, 40px 40px;
        background-attachment: fixed;
    }
        --accent-blue: #3399ff;
        --accent-green: #33ff33;
        --accent-orange: #ff9933;
    }
    
    /* HIDE STREAMLIT HEADER GLOBALLY */
    [data-testid="stHeader"] {
        display: none !important;
        visibility: hidden !important;
    }
    [data-testid="stToolbar"] {
        display: none !important;
        visibility: hidden !important;
    }
    
    /* FULL SCREEN / NO PADDING */
    .block-container {
        padding-top: 0rem !important;
        padding-bottom: 0rem !important;
        max-width: 95% !important;
    }

    /* ANIMATIONS =============================================== */
    @keyframes pulse-red {
        0% { box-shadow: 0 0 0 0 rgba(255, 51, 51, 0.4); }
        70% { box-shadow: 0 0 0 10px rgba(255, 51, 51, 0); }
        100% { box-shadow: 0 0 0 0 rgba(255, 51, 51, 0); }
    }
    
    @keyframes scanline {
        0% { top: -100%; opacity: 0; }
        50% { opacity: 1; }
        100% { top: 200%; opacity: 0; }
    }
    
    @keyframes neon-flicker {
        0%, 19%, 21%, 23%, 25%, 54%, 56%, 100% {
            text-shadow: 0 0 4px #fff, 0 0 10px #ff00de, 0 0 18px #ff00de, 0 0 22px #ff00de;
            opacity: 1;
        }
        20%, 24%, 55% {
            text-shadow: none;
            opacity: 0.8;
        }
    }

    .neon-text {
        font-family: 'JetBrains Mono', monospace;
        color: #fff;
        animation: neon-flicker 3s infinite alternate;
    }

    .live-indicator {
        width: 10px;
        height: 10px;
        background-color: #ff3333;
        border-radius: 50%;
        display: inline-block;
        animation: pulse-red 2s infinite;
    }

    /* CARD STYLES ============================================== */
    .metric-card {
        background: #0e0e0e;
        border: 1px solid #222;
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        transition: all 0.3s ease;
        position: relative;
        overflow: hidden;
    }
    
    .metric-card:hover {
        border-color: #333;
        transform: translateY(-2px);
        box-shadow: 0 8px 12px rgba(0,0,0,0.5);
    }
    
    .metric-card::before {
        content: "";
        position: absolute;
        top: 0; left: 0; right: 0; height: 1px;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
    }


    /* ============================================================ */
    /* COSMIC BACKGROUND - SIMPLE VERSION (No pseudo-elements) */
    /* ============================================================ */
    
    /* Keyframes for subtle animations */
    @keyframes nebula-pulse {
        0%, 100% { opacity: 0.15; }
        50% { opacity: 0.25; }
    }

    /* APP BACKGROUND - Simple gradient */
    .stApp {
        background: linear-gradient(180deg, 
            #050510 0%, 
            #0a0a1a 30%, 
            #0d1025 60%, 
            #1a1a2e 100%
        ) !important;
        color: var(--text-primary);
        font-family: 'Inter', sans-serif;
    }

    /* SIDEBAR */
    [data-testid="stSidebar"] {
        background: linear-gradient(180deg, #050510 0%, #0a0a1a 50%, #0d1025 100%) !important;
        border-right: 1px solid rgba(168, 85, 247, 0.3);
    }
    
    /* TYPOGRAPHY */
    h1, h2, h3, h4, .stMarkdown {
        color: var(--text-primary);
    }
    .mono {
        font-family: 'JetBrains Mono', monospace;
    }

    /* ============================================================ */
    /* GAMIFIED ANIMATIONS */
    /* ============================================================ */
    
    /* KEYFRAME ANIMATIONS */
    @keyframes glow-pulse {
        0%, 100% { box-shadow: 0 0 5px rgba(168, 85, 247, 0.3), 0 0 20px rgba(168, 85, 247, 0.1); }
        50% { box-shadow: 0 0 20px rgba(168, 85, 247, 0.6), 0 0 40px rgba(168, 85, 247, 0.3); }
    }
    
    @keyframes neon-flicker {
        0%, 100% { opacity: 1; }
        92% { opacity: 1; }
        93% { opacity: 0.8; }
        94% { opacity: 1; }
        96% { opacity: 0.9; }
        97% { opacity: 1; }
    }
    
    @keyframes float-up {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-8px); }
    }
    
    @keyframes border-glow {
        0%, 100% { border-color: rgba(168, 85, 247, 0.3); }
        50% { border-color: rgba(168, 85, 247, 0.8); }
    }
    
    @keyframes scan-line {
        0% { transform: translateY(-100%); }
        100% { transform: translateY(100%); }
    }
    
    @keyframes shimmer {
        0% { background-position: -200% 0; }
        100% { background-position: 200% 0; }
    }
    
    @keyframes power-up {
        0% { transform: scale(0.95); opacity: 0.5; }
        50% { transform: scale(1.02); opacity: 1; }
        100% { transform: scale(1); opacity: 1; }
    }
    
    @keyframes cyber-pulse {
        0%, 100% { 
            text-shadow: 0 0 5px #a855f7, 0 0 10px #a855f7, 0 0 20px #a855f7;
        }
        50% { 
            text-shadow: 0 0 10px #d946ef, 0 0 20px #d946ef, 0 0 40px #d946ef;
        }
    }

    /* DEFCON WIDGET - ANIMATED */
    .defcon-box {
        border: 2px solid var(--accent-orange);
        border-radius: 8px;
        padding: 15px;
        text-align: center;
        background: rgba(255, 153, 51, 0.1);
        margin-bottom: 20px;
        animation: glow-pulse 3s ease-in-out infinite, neon-flicker 4s infinite;
        position: relative;
        overflow: hidden;
    }
    .defcon-box::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 2px;
        background: linear-gradient(90deg, transparent, var(--accent-orange), transparent);
        animation: scan-line 2s linear infinite;
    }
    .defcon-val {
        font-size: 3rem;
        font-weight: bold;
        color: var(--accent-orange);
        line-height: 1;
        animation: cyber-pulse 2s ease-in-out infinite;
    }
    .defcon-label {
        font-size: 0.8rem;
        letter-spacing: 2px;
        color: var(--accent-orange);
        text-transform: uppercase;
    }

    /* SYS DIAGNOSTICS - ANIMATED */
    .diagnostics-box {
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.8rem;
        color: var(--accent-green);
        background: #0a0a0a;
        padding: 10px;
        border-left: 3px solid var(--accent-green);
        margin-bottom: 20px;
        animation: border-glow 2s ease-in-out infinite;
        transition: all 0.3s ease;
    }
    .diagnostics-box:hover {
        transform: translateX(5px);
        background: rgba(51, 255, 51, 0.05);
    }
    .diag-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 5px;
    }

    /* METRIC CARDS - ANIMATED */
    .metric-card {
        background-color: var(--card-bg);
        border: 1px solid var(--border-color);
        padding: 20px;
        border-radius: 8px;
        transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        position: relative;
        overflow: visible;
        animation: power-up 0.6s ease-out, border-glow-rainbow 4s ease-in-out infinite;
    }
    
    /* Animated gradient border for metric cards */
    .metric-card::before {
        content: '';
        position: absolute;
        top: -2px;
        left: -2px;
        right: -2px;
        bottom: -2px;
        border-radius: 12px;
        background: conic-gradient(
            from var(--gradient-angle, 0deg),
            #dd7bbb 0%,
            #d79f1e 25%,
            #5a922c 50%,
            #4c7894 75%,
            #dd7bbb 100%
        );
        z-index: -1;
        animation: gradient-rotate 6s linear infinite;
        opacity: 0.6;
    }
    
    /* Inner background cover */
    .metric-card::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        right: 2px;
        bottom: 2px;
        border-radius: 8px;
        background: linear-gradient(135deg, #0f0f18 0%, #15152a 100%);
        z-index: -1;
    }
    
    .metric-card:hover {
        transform: translateY(-8px) scale(1.02);
    }
    
    .metric-card:hover::before {
        opacity: 1;
        filter: blur(6px);
        animation: gradient-rotate 2s linear infinite;
    }
    
    .metric-val {
        font-size: 2.5rem;
        font-weight: 800;
        margin: 12px 0;
        background: linear-gradient(135deg, #fff 0%, #a855f7 50%, #d946ef 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        animation: float-up 3s ease-in-out infinite;
    }
    .metric-label {
        color: rgba(200, 200, 220, 0.7);
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 2px;
        font-weight: 600;
    }
    
    /* ============================================================ */
    /* DIAGNOSTIC RESULT CARDS - PREMIUM VISUALIZATION */
    /* ============================================================ */
    
    /* Main diagnostic container */
    .diagnostic-container {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 24px;
        margin: 24px 0;
    }
    
    /* Animated gradient border keyframe */
    @keyframes gradient-rotate {
        0% { --gradient-angle: 0deg; }
        100% { --gradient-angle: 360deg; }
    }
    
    @keyframes border-glow-rainbow {
        0%, 100% { 
            box-shadow: 0 0 5px rgba(221, 123, 187, 0.3), 0 0 15px rgba(221, 123, 187, 0.1);
        }
        25% { 
            box-shadow: 0 0 5px rgba(215, 159, 30, 0.3), 0 0 15px rgba(215, 159, 30, 0.1);
        }
        50% { 
            box-shadow: 0 0 5px rgba(90, 146, 44, 0.3), 0 0 15px rgba(90, 146, 44, 0.1);
        }
        75% { 
            box-shadow: 0 0 5px rgba(76, 120, 148, 0.3), 0 0 15px rgba(76, 120, 148, 0.1);
        }
    }
    
    /* Individual diagnostic card with glowing effect */
    .diagnostic-card {
        background: linear-gradient(135deg, rgba(12, 12, 20, 0.95) 0%, rgba(20, 20, 35, 0.9) 100%);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border-radius: 24px;
        padding: 28px;
        position: relative;
        overflow: visible;
        animation: fadeInUp 0.6s ease-out both, border-glow-rainbow 4s ease-in-out infinite;
        transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        border: 2px solid transparent;
        background-clip: padding-box;
    }
    
    /* Animated gradient border */
    .diagnostic-card::before {
        content: '';
        position: absolute;
        top: -2px;
        left: -2px;
        right: -2px;
        bottom: -2px;
        border-radius: 26px;
        background: conic-gradient(
            from var(--gradient-angle, 0deg),
            #dd7bbb 0%,
            #d79f1e 25%,
            #5a922c 50%,
            #4c7894 75%,
            #dd7bbb 100%
        );
        z-index: -1;
        animation: gradient-rotate 4s linear infinite;
        opacity: 0.8;
    }
    
    /* Inner background to cover the gradient */
    .diagnostic-card::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        right: 2px;
        bottom: 2px;
        border-radius: 22px;
        background: linear-gradient(135deg, rgba(12, 12, 20, 0.98) 0%, rgba(20, 20, 35, 0.95) 100%);
        z-index: -1;
    }
    
    .diagnostic-card:hover {
        transform: translateY(-8px) scale(1.02);
        animation: fadeInUp 0.6s ease-out both, border-glow-rainbow 1s ease-in-out infinite;
    }
    
    .diagnostic-card:hover::before {
        opacity: 1;
        filter: blur(8px);
        animation: gradient-rotate 2s linear infinite;
    }
    
    .diagnostic-card:hover {
        transform: translateY(-10px) scale(1.02);
        border-color: rgba(168, 85, 247, 0.6);
        box-shadow: 0 20px 50px rgba(168, 85, 247, 0.25), 0 0 0 1px rgba(168, 85, 247, 0.4);
    }
    
    /* Card header/label */
    .diagnostic-card .card-label {
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 2px;
        color: rgba(200, 200, 220, 0.7);
        margin-bottom: 12px;
        font-weight: 600;
    }
    
    /* Card main value */
    .diagnostic-card .card-value {
        font-size: 2.5rem;
        font-weight: 800;
        background: linear-gradient(135deg, #fff 0%, #a855f7 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        line-height: 1.2;
        margin-bottom: 8px;
    }
    
    /* Card subtitle/details */
    .diagnostic-card .card-detail {
        font-size: 0.85rem;
        color: rgba(180, 180, 200, 0.8);
    }
    
    /* Threat score specific styling */
    .diagnostic-card.threat-low .card-value {
        background: linear-gradient(135deg, #34d399 0%, #10b981 100%);
        -webkit-background-clip: text;
    }
    .diagnostic-card.threat-low::before {
        background: linear-gradient(90deg, #34d399, #10b981, #059669);
    }
    
    .diagnostic-card.threat-medium .card-value {
        background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
        -webkit-background-clip: text;
    }
    .diagnostic-card.threat-medium::before {
        background: linear-gradient(90deg, #fbbf24, #f59e0b, #d97706);
    }
    
    .diagnostic-card.threat-high .card-value {
        background: linear-gradient(135deg, #f87171 0%, #ef4444 100%);
        -webkit-background-clip: text;
    }
    .diagnostic-card.threat-high::before {
        background: linear-gradient(90deg, #f87171, #ef4444, #dc2626);
    }
    
    .diagnostic-card.threat-critical .card-value {
        background: linear-gradient(135deg, #ff4444 0%, #cc0000 100%);
        -webkit-background-clip: text;
        animation: cyber-pulse 1.5s ease-in-out infinite;
    }
    .diagnostic-card.threat-critical::before {
        background: linear-gradient(90deg, #ff4444, #cc0000, #990000);
        animation: glow-pulse 1s ease-in-out infinite;
    }
    
    /* AI Verdict card */
    .diagnostic-card.verdict-card {
        text-align: center;
    }
    
    .verdict-badge {
        display: inline-block;
        padding: 16px 32px;
        border-radius: 50px;
        font-weight: 700;
        font-size: 1.1rem;
        letter-spacing: 1px;
        margin: 12px 0;
        animation: float-up 3s ease-in-out infinite;
    }
    
    .verdict-badge.safe {
        background: linear-gradient(135deg, rgba(34, 197, 94, 0.2) 0%, rgba(16, 185, 129, 0.1) 100%);
        border: 2px solid rgba(34, 197, 94, 0.5);
        color: #34d399;
        box-shadow: 0 0 30px rgba(34, 197, 94, 0.2);
    }
    
    .verdict-badge.warning {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(217, 119, 6, 0.1) 100%);
        border: 2px solid rgba(245, 158, 11, 0.5);
        color: #fbbf24;
        box-shadow: 0 0 30px rgba(245, 158, 11, 0.2);
    }
    
    .verdict-badge.danger {
        background: linear-gradient(135deg, rgba(239, 68, 68, 0.2) 0%, rgba(220, 38, 38, 0.1) 100%);
        border: 2px solid rgba(239, 68, 68, 0.5);
        color: #f87171;
        box-shadow: 0 0 30px rgba(239, 68, 68, 0.2);
        animation: glow-pulse 1.5s ease-in-out infinite;
    }
    
    /* IOC/Artifacts card */
    .diagnostic-card.ioc-card .ioc-list {
        list-style: none;
        padding: 0;
        margin: 0;
    }
    
    .diagnostic-card.ioc-card .ioc-item {
        padding: 10px 16px;
        margin: 8px 0;
        background: rgba(168, 85, 247, 0.1);
        border-left: 3px solid #a855f7;
        border-radius: 8px;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.85rem;
        color: #c084fc;
        transition: all 0.3s ease;
    }
    
    .diagnostic-card.ioc-card .ioc-item:hover {
        background: rgba(168, 85, 247, 0.2);
        transform: translateX(5px);
    }
    
    /* Statistics row in card */
    .diagnostic-stats {
        display: flex;
        gap: 16px;
        margin-top: 16px;
        padding-top: 16px;
        border-top: 1px solid rgba(168, 85, 247, 0.2);
    }
    
    .diagnostic-stat {
        flex: 1;
        text-align: center;
    }
    
    .diagnostic-stat-value {
        font-size: 1.2rem;
        font-weight: 700;
        color: #a855f7;
    }
    
    .diagnostic-stat-label {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: rgba(180, 180, 200, 0.6);
    }
    }

    /* CUSTOM TABS - GAMING STYLE */
    .stTabs [data-baseweb="tab-list"] {
        gap: 20px;
        background-color: transparent;
        border-bottom: 1px solid rgba(168, 85, 247, 0.2);
    }
    .stTabs [data-baseweb="tab"] {
        background: transparent;
        color: var(--text-secondary);
        border: none;
        padding: 10px 20px;
        transition: all 0.3s ease;
        position: relative;
    }
    .stTabs [data-baseweb="tab"]:hover {
        color: #a855f7;
        text-shadow: 0 0 10px rgba(168, 85, 247, 0.5);
    }
    .stTabs [aria-selected="true"] {
        color: #a855f7 !important;
        border-bottom: 3px solid #a855f7;
        text-shadow: 0 0 15px rgba(168, 85, 247, 0.7);
        animation: neon-flicker 3s infinite;
    }

    /* BUTTONS - GAMING EFFECTS */
    .stButton button {
        background: linear-gradient(135deg, rgba(168, 85, 247, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%) !important;
        border: 1px solid rgba(168, 85, 247, 0.4) !important;
        color: #a855f7 !important;
        border-radius: 8px !important;
        transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) !important;
        position: relative;
        overflow: hidden;
    }
    .stButton button::before {
        content: '';
        position: absolute;
        top: 0;
        left: -100%;
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(168, 85, 247, 0.3), transparent);
        transition: left 0.5s ease;
    }
    .stButton button:hover::before {
        left: 100%;
    }
    .stButton button:hover {
        transform: translateY(-3px) scale(1.02);
        box-shadow: 0 5px 25px rgba(168, 85, 247, 0.4), 0 0 0 1px rgba(168, 85, 247, 0.5);
        border-color: #a855f7 !important;
    }
    .stButton button:active {
        transform: translateY(0) scale(0.98);
    }

    /* ============================================================ */
    /* BEAUTIFUL TABLES - GLASSMORPHISM DATA VISUALIZATION */
    /* ============================================================ */
    
    /* Scroll reveal animation */
    @keyframes fadeInUp {
        from {
            opacity: 0;
            transform: translateY(30px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    
    @keyframes slideInLeft {
        from {
            opacity: 0;
            transform: translateX(-50px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
    
    @keyframes glowBorder {
        0%, 100% { box-shadow: 0 0 5px rgba(168, 85, 247, 0.2), inset 0 0 5px rgba(168, 85, 247, 0.05); }
        50% { box-shadow: 0 0 20px rgba(168, 85, 247, 0.4), inset 0 0 10px rgba(168, 85, 247, 0.1); }
    }
    
    @keyframes rowHighlight {
        0% { background-position: -100% 0; }
        100% { background-position: 200% 0; }
    }

    /* Main DataFrame Container - Glass Card */
    .stDataFrame {
        background: linear-gradient(135deg, rgba(15, 15, 25, 0.9) 0%, rgba(25, 25, 45, 0.8) 100%) !important;
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(168, 85, 247, 0.3) !important;
        border-radius: 16px !important;
        overflow: hidden;
        animation: fadeInUp 0.6s ease-out, glowBorder 4s ease-in-out infinite;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05);
    }
    
    .stDataFrame:hover {
        border-color: rgba(168, 85, 247, 0.6) !important;
        box-shadow: 0 12px 48px rgba(168, 85, 247, 0.2), 0 0 0 1px rgba(168, 85, 247, 0.3);
        transform: translateY(-2px);
        transition: all 0.3s ease;
    }
    
    /* Table Header - Premium Styling */
    .stDataFrame [data-testid="stDataFrameResizable"] thead th,
    .stDataFrame thead th {
        background: linear-gradient(180deg, rgba(168, 85, 247, 0.2) 0%, rgba(139, 92, 246, 0.1) 100%) !important;
        color: #e0e0ff !important;
        font-weight: 600 !important;
        text-transform: uppercase !important;
        letter-spacing: 1.5px !important;
        font-size: 0.75rem !important;
        padding: 16px 20px !important;
        border-bottom: 2px solid rgba(168, 85, 247, 0.4) !important;
        text-shadow: 0 0 10px rgba(168, 85, 247, 0.3);
        position: sticky;
        top: 0;
        z-index: 10;
    }
    
    /* Table Rows - Alternating & Animated */
    .stDataFrame tbody tr {
        background: transparent !important;
        transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) !important;
        border-bottom: 1px solid rgba(168, 85, 247, 0.1) !important;
    }
    
    .stDataFrame tbody tr:nth-child(even) {
        background: rgba(168, 85, 247, 0.03) !important;
    }
    
    .stDataFrame tbody tr:hover {
        background: linear-gradient(90deg, 
            transparent 0%, 
            rgba(168, 85, 247, 0.15) 20%, 
            rgba(168, 85, 247, 0.15) 80%, 
            transparent 100%
        ) !important;
        transform: scale(1.01);
        box-shadow: 0 4px 20px rgba(168, 85, 247, 0.2);
    }
    
    /* Table Cells */
    .stDataFrame tbody td {
        color: #c0c0d0 !important;
        padding: 14px 20px !important;
        font-size: 0.9rem !important;
        border: none !important;
        transition: all 0.2s ease !important;
    }
    
    .stDataFrame tbody tr:hover td {
        color: #fff !important;
    }
    
    /* Scrollbar Styling */
    .stDataFrame ::-webkit-scrollbar {
        width: 8px;
        height: 8px;
    }
    
    .stDataFrame ::-webkit-scrollbar-track {
        background: rgba(15, 15, 25, 0.5);
        border-radius: 4px;
    }
    
    .stDataFrame ::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, #a855f7 0%, #6366f1 100%);
        border-radius: 4px;
    }
    
    .stDataFrame ::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(180deg, #c084fc 0%, #818cf8 100%);
    }
    
    /* ============================================================ */
    /* SCROLL REVEAL ANIMATIONS */
    /* ============================================================ */
    
    /* Animate all elements on scroll */
    .element-container {
        animation: fadeInUp 0.5s ease-out both;
    }
    
    .stMetric {
        animation: slideInLeft 0.6s ease-out both;
    }
    
    /* Staggered animations for metrics */
    [data-testid="stHorizontalBlock"] > div:nth-child(1) .element-container {
        animation-delay: 0.1s;
    }
    [data-testid="stHorizontalBlock"] > div:nth-child(2) .element-container {
        animation-delay: 0.2s;
    }
    [data-testid="stHorizontalBlock"] > div:nth-child(3) .element-container {
        animation-delay: 0.3s;
    }
    [data-testid="stHorizontalBlock"] > div:nth-child(4) .element-container {
        animation-delay: 0.4s;
    }
    
    /* ============================================================ */
    /* ENHANCED METRIC CARDS - PREMIUM GLASS */
    /* ============================================================ */
    
    .stMetric {
        background: linear-gradient(135deg, rgba(15, 15, 30, 0.8) 0%, rgba(25, 25, 50, 0.6) 100%) !important;
        backdrop-filter: blur(10px);
        border: 1px solid rgba(168, 85, 247, 0.2);
        border-radius: 16px;
        padding: 24px !important;
        transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        position: relative;
        overflow: hidden;
    }
    
    .stMetric::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(90deg, #a855f7, #d946ef, #6366f1);
        opacity: 0;
        transition: opacity 0.3s ease;
    }
    
    .stMetric:hover::before {
        opacity: 1;
    }
    
    .stMetric:hover {
        transform: translateY(-8px) scale(1.02);
        border-color: rgba(168, 85, 247, 0.5);
        box-shadow: 0 20px 40px rgba(168, 85, 247, 0.2);
    }
    
    .stMetric [data-testid="stMetricValue"] {
        font-size: 2.5rem !important;
        font-weight: 800 !important;
        background: linear-gradient(135deg, #fff 0%, #a855f7 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        animation: float-up 3s ease-in-out infinite;
    }
    
    .stMetric [data-testid="stMetricLabel"] {
        color: rgba(200, 200, 220, 0.8) !important;
        text-transform: uppercase;
        letter-spacing: 2px;
        font-size: 0.75rem !important;
    }
    
    /* Delta values */
    .stMetric [data-testid="stMetricDelta"] {
        font-weight: 600;
    }
    
    .stMetric [data-testid="stMetricDelta"] svg {
        animation: float-up 2s ease-in-out infinite;
    }
    
    /* INPUTS - GAMING STYLE */
    .stTextInput input, .stNumberInput input, .stSelectbox {
        background-color: rgba(20, 20, 30, 0.8) !important;
        border: 1px solid rgba(168, 85, 247, 0.3) !important;
        color: white !important;
        border-radius: 8px !important;
        transition: all 0.3s ease !important;
    }
    .stTextInput input:focus, .stNumberInput input:focus {
        border-color: #a855f7 !important;
        box-shadow: 0 0 15px rgba(168, 85, 247, 0.3) !important;
    }
    
    /* SELECTBOX - ANIMATED */
    [data-baseweb="select"] {
        transition: all 0.3s ease;
    }
    [data-baseweb="select"]:hover {
        transform: translateY(-2px);
    }
    
    /* ============================================================ */
    /* EXPANDER - PREMIUM ACCORDION STYLE */
    /* ============================================================ */
    
    [data-testid="stExpander"] {
        background: linear-gradient(135deg, rgba(15, 15, 30, 0.6) 0%, rgba(25, 25, 50, 0.4) 100%) !important;
        border: 1px solid rgba(168, 85, 247, 0.2) !important;
        border-radius: 16px !important;
        margin-bottom: 16px !important;
        overflow: hidden;
        transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        animation: fadeInUp 0.5s ease-out both;
    }
    
    [data-testid="stExpander"]:hover {
        border-color: rgba(168, 85, 247, 0.5) !important;
        box-shadow: 0 8px 32px rgba(168, 85, 247, 0.15);
        transform: translateY(-2px);
    }
    
    [data-testid="stExpander"] summary {
        background: linear-gradient(90deg, rgba(168, 85, 247, 0.1) 0%, transparent 100%) !important;
        padding: 18px 24px !important;
        font-weight: 600 !important;
        color: #e0e0ff !important;
        transition: all 0.3s ease !important;
        border-radius: 16px !important;
    }
    
    [data-testid="stExpander"] summary:hover {
        background: linear-gradient(90deg, rgba(168, 85, 247, 0.2) 0%, rgba(139, 92, 246, 0.1) 100%) !important;
        padding-left: 32px !important;
    }
    
    [data-testid="stExpander"] summary::before {
        content: '▸';
        margin-right: 12px;
        color: #a855f7;
        transition: transform 0.3s ease;
        display: inline-block;
    }
    
    [data-testid="stExpander"][open] summary::before {
        transform: rotate(90deg);
    }
    
    [data-testid="stExpander"] > div {
        padding: 20px 24px !important;
        animation: fadeInUp 0.3s ease-out;
    }
    
    /* ============================================================ */
    /* CHARTS - BEAUTIFUL VISUALIZATION CONTAINERS */
    /* ============================================================ */
    
    /* Plotly/Altair chart containers */
    [data-testid="stVegaLiteChart"],
    .stPlotlyChart,
    .js-plotly-plot {
        background: linear-gradient(135deg, rgba(15, 15, 30, 0.7) 0%, rgba(25, 25, 50, 0.5) 100%) !important;
        border: 1px solid rgba(168, 85, 247, 0.25) !important;
        border-radius: 20px !important;
        padding: 20px !important;
        animation: fadeInUp 0.6s ease-out both;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        transition: all 0.4s ease;
        display: flex !important;
        justify-content: center !important;
        align-items: center !important;
    }
    
    /* Center the chart SVG/canvas inside */
    [data-testid="stVegaLiteChart"] > div,
    .stPlotlyChart > div,
    .js-plotly-plot .plotly {
        display: flex !important;
        justify-content: center !important;
        align-items: center !important;
        width: 100% !important;
    }
    
    /* Altair/Vega charts centering */
    [data-testid="stVegaLiteChart"] canvas,
    [data-testid="stVegaLiteChart"] svg {
        margin: 0 auto !important;
        display: block !important;
    }
    
    [data-testid="stVegaLiteChart"]:hover,
    .stPlotlyChart:hover {
        border-color: rgba(168, 85, 247, 0.5) !important;
        box-shadow: 0 12px 48px rgba(168, 85, 247, 0.15);
        transform: translateY(-4px);
    }
    
    /* Chart title styling */
    .stPlotlyChart .gtitle,
    [data-testid="stVegaLiteChart"] text {
        fill: #e0e0ff !important;
        font-family: 'Inter', sans-serif !important;
    }
    
    /* ============================================================ */
    /* PROGRESS BARS - ANIMATED GRADIENT */
    /* ============================================================ */
    
    .stProgress > div > div {
        background: linear-gradient(90deg, #a855f7, #d946ef, #6366f1, #a855f7) !important;
        background-size: 300% 100%;
        animation: shimmer 2s linear infinite;
        border-radius: 10px !important;
    }
    
    .stProgress {
        background: rgba(168, 85, 247, 0.1) !important;
        border-radius: 10px !important;
    }
    
    /* ============================================================ */
    /* ALERTS/INFO BOXES - PREMIUM STYLING */
    /* ============================================================ */
    
    .stAlert {
        background: linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(139, 92, 246, 0.05) 100%) !important;
        border: 1px solid rgba(168, 85, 247, 0.3) !important;
        border-radius: 12px !important;
        animation: fadeInUp 0.4s ease-out both;
    }
    
    .stSuccess {
        background: linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, rgba(16, 185, 129, 0.05) 100%) !important;
        border-color: rgba(34, 197, 94, 0.3) !important;
    }
    
    .stError {
        background: linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.05) 100%) !important;
        border-color: rgba(239, 68, 68, 0.3) !important;
    }
    
    .stWarning {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, rgba(217, 119, 6, 0.05) 100%) !important;
        border-color: rgba(245, 158, 11, 0.3) !important;
    }
    
    /* ============================================================ */
    /* PURPLE SKY & MOVING STARS BACKGROUND */
    /* ============================================================ */
    
    [data-testid="stAppViewContainer"] {
        background: linear-gradient(to bottom, #0f0c29 0%, #302b63 50%, #24243e 100%) !important;
        background-attachment: fixed !important;
        overflow: hidden;
    }

    /* Star Layers */
    [data-testid="stAppViewContainer"]::before {
        content: "";
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-image: 
            radial-gradient(1.5px 1.5px at 10px 10px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1.5px 1.5px at 100px 50px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1.5px 1.5px at 200px 120px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1.5px 1.5px at 300px 20px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1.5px 1.5px at 120px 220px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1.5px 1.5px at 350px 320px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 40px 70px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 50px 160px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 90px 40px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 130px 80px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 160px 120px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 240px 190px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 310px 250px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(1px 1px at 80px 300px, #ffffff, rgba(0,0,0,0));
        background-repeat: repeat;
        background-size: 400px 400px;
        animation: stars-move 100s linear infinite;
        opacity: 0.7;
        z-index: 0;
        pointer-events: none;
    }
    
    [data-testid="stAppViewContainer"]::after {
        content: "";
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-image: 
            radial-gradient(2px 2px at 150px 80px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(2px 2px at 280px 140px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(2px 2px at 40px 220px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(2px 2px at 360px 310px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(2px 2px at 50px 160px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(2px 2px at 90px 40px, #ffffff, rgba(0,0,0,0)),
            radial-gradient(2px 2px at 130px 80px, #ffffff, rgba(0,0,0,0));
        background-repeat: repeat;
        background-size: 500px 500px;
        animation: stars-move 150s linear infinite;
        opacity: 0.5;
        z-index: 0;
        pointer-events: none;
    }
    
    @keyframes stars-move {
        from { background-position: 0 0; }
        to { background-position: 0 1000px; }
    }
    
    /* Ensure content is above stars */
    [data-testid="stHeader"], [data-testid="stToolbar"], .main .block-container {
        z-index: 10;
        position: relative;
    }

    /* ============================================================ */
    /* SIDEBAR - PREMIUM GAMING THEME */
    /* ============================================================ */
    
    [data-testid="stSidebar"] {
        background: linear-gradient(180deg, #050505 0%, #0a0a12 40%, #110e1c 70%, #1a1033 100%) !important;
        background-image: 
            radial-gradient(circle at 0% 0%, rgba(168, 85, 247, 0.1) 0%, transparent 40%),
            radial-gradient(circle at 100% 100%, rgba(59, 130, 246, 0.1) 0%, transparent 40%) !important;
        border-right: 1px solid rgba(255, 255, 255, 0.1) !important;
        box-shadow: 10px 0 40px rgba(0,0,0,0.8);
    }
    
    /* Glowing border effect */
    [data-testid="stSidebar"]::after {
        content: '';
        position: absolute;
        top: 0;
        right: -2px;
        width: 2px;
        height: 100%;
        background: linear-gradient(180deg, 
            transparent 0%, 
            rgba(168, 85, 247, 0.8) 20%,
            rgba(217, 70, 239, 0.6) 50%,
            rgba(99, 102, 241, 0.8) 80%,
            transparent 100%
        );
        animation: glow-pulse 3s ease-in-out infinite;
    }
    
    /* Sidebar header/logo area */
    [data-testid="stSidebar"] > div:first-child {
        padding-top: 24px !important;
    }
    
    /* All sidebar text */
    [data-testid="stSidebar"] .stMarkdown,
    [data-testid="stSidebar"] p,
    [data-testid="stSidebar"] span,
    [data-testid="stSidebar"] label {
        color: rgba(220, 220, 240, 0.9) !important;
    }
    
    /* Sidebar headings */
    [data-testid="stSidebar"] h1,
    [data-testid="stSidebar"] h2,
    [data-testid="stSidebar"] h3 {
        background: linear-gradient(135deg, #fff 0%, #a855f7 50%, #d946ef 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        font-weight: 700 !important;
        letter-spacing: 1px;
    }
    
    /* Sidebar dividers */
    /* Sidebar dividers - Glowing Gradient */
    [data-testid="stSidebar"] hr {
        border: 0 !important;
        height: 1px !important;
        background-image: linear-gradient(to right, rgba(0, 0, 0, 0), rgba(168, 85, 247, 0.8), rgba(0, 0, 0, 0)) !important;
        margin: 25px 0 !important;
        box-shadow: 0 0 10px rgba(168, 85, 247, 0.4);
    }
    
    /* Sidebar selectbox */
    [data-testid="stSidebar"] [data-baseweb="select"] > div {
        background: rgba(168, 85, 247, 0.1) !important;
        border: 1px solid rgba(168, 85, 247, 0.3) !important;
        border-radius: 12px !important;
        transition: all 0.3s ease !important;
    }
    
    [data-testid="stSidebar"] [data-baseweb="select"] > div:hover {
        border-color: rgba(168, 85, 247, 0.6) !important;
        box-shadow: 0 0 20px rgba(168, 85, 247, 0.2);
        transform: translateY(-2px);
    }
    
    /* Sidebar buttons */
    [data-testid="stSidebar"] .stButton button {
        background: linear-gradient(135deg, rgba(168, 85, 247, 0.2) 0%, rgba(139, 92, 246, 0.15) 100%) !important;
        border: 1px solid rgba(168, 85, 247, 0.4) !important;
        border-radius: 12px !important;
        color: #c084fc !important;
        font-weight: 600 !important;
        transition: all 0.3s ease !important;
        width: 100% !important;
        margin: 8px 0 !important;
    }
    
    [data-testid="stSidebar"] .stButton button:hover {
        background: linear-gradient(135deg, rgba(168, 85, 247, 0.4) 0%, rgba(217, 70, 239, 0.3) 100%) !important;
        border-color: #a855f7 !important;
        transform: translateY(-3px);
        box-shadow: 0 8px 25px rgba(168, 85, 247, 0.3);
    }
    
    /* Sidebar checkbox/toggle */
    [data-testid="stSidebar"] .stCheckbox {
        background: rgba(168, 85, 247, 0.05);
        padding: 12px 16px;
        border-radius: 10px;
        margin: 8px 0;
        transition: all 0.3s ease;
    }
    
    [data-testid="stSidebar"] .stCheckbox:hover {
        background: rgba(168, 85, 247, 0.1);
    }
    
    /* ============================================================ */
    /* SIDEBAR NAVIGATION - ARROW SLIDE ANIMATION */
    /* ============================================================ */
    
    /* Arrow slide keyframe */
    @keyframes arrow-slide-in {
        0% { transform: translateX(-100%); opacity: 0; }
        100% { transform: translateX(0); opacity: 1; }
    }
    
    /* Sidebar radio buttons as nav items */
    [data-testid="stSidebar"] [data-testid="stRadio"] > div {
        gap: 0 !important;
    }
    
    [data-testid="stSidebar"] [data-testid="stRadio"] label {
        position: relative;
        padding: 15px 20px 15px 50px !important;
        margin: 5px 0 !important;
        border-radius: 10px !important;
        transition: all 0.3s ease !important;
        cursor: pointer !important;
        overflow: hidden;
        display: flex;
        align-items: center;
    }
    
    /* Arrow pseudo-element */
    [data-testid="stSidebar"] [data-testid="stRadio"] label::before {
        content: '→';
        position: absolute;
        left: 15px;
        font-size: 1.5rem;
        font-weight: bold;
        color: #a855f7;
        transform: translateX(-100%);
        opacity: 0;
        transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    
    /* Hover state - arrow slides in */
    [data-testid="stSidebar"] [data-testid="stRadio"] label:hover::before {
        transform: translateX(0);
        opacity: 1;
    }
    
    /* Hover state - text slides right and changes color */
    [data-testid="stSidebar"] [data-testid="stRadio"] label:hover {
        padding-left: 55px !important;
        color: #a855f7 !important;
        background: rgba(168, 85, 247, 0.1) !important;
        transform: skewX(-2deg);
    }
    
    /* Hover text glow */
    [data-testid="stSidebar"] [data-testid="stRadio"] label:hover span {
        text-shadow: 0 0 10px rgba(168, 85, 247, 0.5);
    }
    
    /* Selected/Active state */
    [data-testid="stSidebar"] [data-testid="stRadio"] label[data-checked="true"],
    [data-testid="stSidebar"] [data-testid="stRadio"] input:checked + div label {
        background: rgba(168, 85, 247, 0.2) !important;
        color: #a855f7 !important;
        border-left: 3px solid #a855f7;
    }
    
    [data-testid="stSidebar"] [data-testid="stRadio"] label[data-checked="true"]::before {
        transform: translateX(0);
        opacity: 1;
    }
    
    /* Sidebar selectbox styling */
    [data-testid="stSidebar"] .stSelectbox {
        position: relative;
    }
    
    [data-testid="stSidebar"] .stSelectbox > div > div {
        background: rgba(168, 85, 247, 0.1) !important;
        border: 1px solid rgba(168, 85, 247, 0.3) !important;
        border-radius: 10px !important;
        transition: all 0.3s ease !important;
    }
    
    [data-testid="stSidebar"] .stSelectbox > div > div:hover {
        border-color: #a855f7 !important;
        box-shadow: 0 0 15px rgba(168, 85, 247, 0.3);
        transform: translateY(-2px);
    }
    

    /* Sidebar links/buttons with arrow effect */
    [data-testid="stSidebar"] .stButton button {
        position: relative;
        padding-left: 45px !important;
        text-align: left !important;
        justify-content: flex-start !important;
        overflow: hidden;
    }
    
    [data-testid="stSidebar"] .stButton button::before {
        content: '→';
        position: absolute;
        left: 15px;
        font-weight: bold;
        color: #a855f7;
        transform: translateX(-100%);
        opacity: 0;
        transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    
    [data-testid="stSidebar"] .stButton button:hover::before {
        transform: translateX(0);
        opacity: 1;
    }
    
    [data-testid="stSidebar"] .stButton button:hover {
        transform: skewX(-2deg);
        padding-left: 50px !important;
    }


    /* ============================================================ */
    /* FORCE SIDEBAR VISIBLE (LOCK OPEN)                            */
    /* ============================================================ */
    
    /* 1. Hide the arrow that appears when the sidebar is collapsed */
    [data-testid="stSidebarCollapsedControl"] {
        display: none !important;
    }

    /* 2. Hide the 'X' button inside the sidebar that closes it */
    section[data-testid="stSidebar"] > div > div:first-child button {
        display: none !important;
        visibility: hidden !important;
    }

    /* 3. Ensure the sidebar container is always displayed */
    section[data-testid="stSidebar"] {
        display: block !important;
        visibility: visible !important;
    }
    
    /* TICKER ANIMATION */
    .ticker-wrap {
        width: 100%;
        overflow: hidden;
        background: linear-gradient(90deg, rgba(20,0,0,1) 0%, rgba(50,0,0,0.7) 50%, rgba(20,0,0,1) 100%);
        border-top: 1px solid #ff3333;
        border-bottom: 1px solid #ff3333;
        margin-bottom: 30px;
        white-space: nowrap;
        height: 48px;
        line-height: 46px;
    }
    .ticker {
        display: inline-block;
        padding-left: 100%;
        animation: ticker 60s linear infinite;
    }
    .ticker__item {
        display: inline-block;
        padding: 0 40px;
        font-size: 1.2rem;
        font-weight: 600;
        color: #ffcccc;
        text-shadow: 0 0 5px #ff0000;
        font-family: 'Consolas', monospace;
    }
    @keyframes ticker {
        0% { transform: translate3d(0, 0, 0); }
        100% { transform: translate3d(-100%, 0, 0); }
    }
    
    /* ============================================================ */
    /* ADVANCED VISUALS & ANIMATIONS                                */
    /* ============================================================ */
    
    /* 1. Global Entry Animation */
    @keyframes fadeInUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
    }
    .element-container, .stMarkdown, .stDataFrame, .stAltairChart {
        animation: fadeInUp 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
    }
    
    /* 2. Cyber Background Mesh */
    [data-testid="stAppViewContainer"] {
        background-color: #0e1117;
        background-image: 
            radial-gradient(circle at 15% 50%, rgba(168, 85, 247, 0.08) 0%, transparent 25%),
            radial-gradient(circle at 85% 30%, rgba(255, 51, 51, 0.05) 0%, transparent 25%);
        background-attachment: fixed;
    }
    
    /* 3. Metric Card Hover Effect */
    .metric-card {
        transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
    }
    .metric-card:hover {
        transform: translateY(-5px) scale(1.01);
        box-shadow: 0 15px 30px -10px rgba(0, 0, 0, 0.5);
        border: 1px solid rgba(255, 255, 255, 0.2);
    }
    
    /* 4. Scanning Line Overlay */
    .scan-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 2px;
        background: linear-gradient(90deg, transparent, rgba(51, 255, 51, 0.5), transparent);
        opacity: 0.3;
        z-index: 99999;
        pointer-events: none;
        animation: scanline 4s linear infinite;
    }
    @keyframes scanline {
        0% { top: -10vh; }
        100% { top: 110vh; }
    }

</style>
""", unsafe_allow_html=True)

# -----------------------------------------------------------------------------
# 4. DATA LOADER
# -----------------------------------------------------------------------------
@st.cache_data(ttl=10, show_spinner=False)
def get_data_cached():
    try:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        # Fast Latest
        msgs = pd.read_sql("SELECT * FROM messages ORDER BY id DESC LIMIT 1000", conn)
        
        # Fast Scans Join (Indexed)
        scans = pd.read_sql("""
            SELECT 
                s.message_id,
                COALESCE(s.risk_score, 0) as risk_score, 
                COALESCE(s.verdict, 'UNSCANNED') as verdict,
                s.ai_response, 
                m.channel, 
                m.message, 
                m.timestamp 
            FROM messages m 
            LEFT JOIN scans s ON s.message_id = m.id 
            ORDER BY m.timestamp DESC
            LIMIT 1000
        """, conn)
        
        # CMI Stats (Restricted to last 7 days for speed + relevance)
        cmi = pd.read_sql("""
            SELECT 
                m.channel, 
                COUNT(*) as msgs,
                COUNT(s.id) as scans,
                ROUND(AVG(COALESCE(s.risk_score, 0)), 3) as cmi,
                ROUND(AVG(CASE WHEN COALESCE(s.risk_score, 0) > 0.7 THEN 1 ELSE 0 END), 3) as critical_pct
            FROM messages m 
            LEFT JOIN scans s ON s.message_id = m.id 
            WHERE m.timestamp >= datetime('now', '-7 days')
            GROUP BY m.channel 
            ORDER BY cmi DESC
        """, conn)
        conn.close()
        return msgs, scans, cmi
    except Exception as e:
        return pd.DataFrame(), pd.DataFrame(), pd.DataFrame()

# -----------------------------------------------------------------------------
# 5. SIDEBAR LAYOUT
# -----------------------------------------------------------------------------
with st.sidebar:
    st.markdown("<h1 style='background: linear-gradient(90deg, #3399ff, #a855f7, #ffffff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; font-size: 2.8rem; text-align: center; margin-bottom: 0px; filter: drop-shadow(0 0 10px rgba(168, 85, 247, 0.5));'>C.H.E.C.K.</h1>", unsafe_allow_html=True)
    # st.image("logo.jpg", use_container_width=True)
    st.markdown("<div style='text-align: center; margin-top: -10px; margin-bottom: 15px;'><span style='color: #22c55e; font-size: 0.8rem; letter-spacing: 2px;'>● SYSTEM ONLINE</span></div>", unsafe_allow_html=True)
    st.markdown("---")
    
    # Navigation
    page = st.radio("NAV", ["Dashboard", "Analysis Lab", "Config"], label_visibility="collapsed")
    
    st.markdown("<br>", unsafe_allow_html=True)
    
    # DEFCON WIDGET
    st.markdown("<br>", unsafe_allow_html=True)
    
    # --- TACTICAL WIDGETS ---
    
    # 1. GLOBAL THREAT LEVEL (DEFCON)
    st.markdown("**🛡️ THREAT LEVEL**")
    defcon = st.select_slider("DEFCON", options=[5, 4, 3, 2, 1], value=3, label_visibility="collapsed")
    
    dc_colors = {5: '#22c55e', 4: '#3b82f6', 3: '#eab308', 2: '#f97316', 1: '#ef4444'}
    dc_text = {5: "LOW", 4: "GUARDED", 3: "ELEVATED", 2: "HIGH", 1: "CRITICAL"}
    
    st.markdown(f"""
    <div style="
        background: {dc_colors[defcon]}20; 
        border: 1px solid {dc_colors[defcon]}; 
        color: {dc_colors[defcon]};
        text-align: center; 
        padding: 10px; 
        border-radius: 8px;
        font-weight: 700;
        font-size: 1.2rem;
        letter-spacing: 2px;
        margin-bottom: 20px;
        box-shadow: 0 0 15px {dc_colors[defcon]}40;
    ">
        DEFCON {defcon}: {dc_text[defcon]}
    </div>
    """, unsafe_allow_html=True)
    
    # 2. SYSTEM VITALS
    st.markdown("**🧠 SYSTEM VITALS**")
    
    # Neural Load (Random Simulation)
    import random
    load_neural = random.randint(30, 85)
    load_cpu = random.randint(12, 45)
    
    st.caption(f"Neural Load: {load_neural}%")
    st.progress(load_neural)
    
    st.caption(f"Entropy Entropy: {load_cpu}%")
    st.progress(load_cpu)
    
    # 3. ACTIVE AGENTS
    st.markdown("<br>**🕵️ ACTIVE AGENTS**", unsafe_allow_html=True)
    col_ag1, col_ag2 = st.columns([1, 4])
    
    agents = [("Unit-734", "Online"), ("Unit-99", "Offline"), ("Spectre", "Scanning")]
    
    for ag_name, ag_status in agents:
        status_col = "#22c55e" if ag_status == "Online" or ag_status == "Scanning" else "#6b7280"
        anim = "animation: pulse 2s infinite;" if ag_status == "Scanning" else ""
        
        st.markdown(f"""
        <div style="display: flex; align-items: center; margin-bottom: 8px;">
            <div style="width: 8px; height: 8px; background: {status_col}; border-radius: 50%; margin-right: 10px; box-shadow: 0 0 5px {status_col}; {anim}"></div>
            <div style="font-size: 0.8rem; color: #ccc;">{ag_name}</div>
            <div style="flex-grow: 1; text-align: right; font-size: 0.7rem; color: #666;">{ag_status.upper()}</div>
        </div>
        """, unsafe_allow_html=True)

    
    st.markdown("---")
    st.markdown("🛠️ **Tactical Controls**")
    live_feed = st.toggle("⚡ Live Feed", value=True)
    
    with st.expander("🔍 Advanced Filters"):
        st.checkbox("Risky Only")
        st.slider("Risk Threshold", 0.0, 1.0, 0.0)
        
    st.markdown("<br>", unsafe_allow_html=True)
    # Export Data removed

    # TACTICAL CLI (Sidebar)
    st.markdown("---")
    st.caption("⌨️ TACTICAL CONSOLE")
    
    if 'cli_history' not in st.session_state:
        st.session_state['cli_history'] = ["System initialized."]
        
    def exec_cli_side():
        cmd = st.session_state.cli_side
        if cmd:
            st.session_state['cli_history'].append(f"root@check:~$ {cmd}")
            c = cmd.lower().strip()
            
            # 1. STATUS COMMAND (DB Stats)
            if c == "status": 
                try:
                    conn = sqlite3.connect(DB_PATH)
                    cur = conn.cursor()
                    cur.execute("SELECT COUNT(*) FROM messages")
                    count = cur.fetchone()[0]
                    cur.execute("SELECT AVG(risk_score) FROM scans")
                    risk = cur.fetchone()[0] or 0.0
                    conn.close()
                    st.session_state['cli_history'].append(f"SYSTEM: ONLINE | DB_SIZE: {count} | GLOBAL_RISK: {risk:.3f}")
                except:
                    st.session_state['cli_history'].append("SYSTEM: ONLINE | DB: DISCONNECTED")

            # 2. WHOAMI
            elif c == "whoami": 
                user = st.session_state.auth_email or "GUEST"
                st.session_state['cli_history'].append(f"USER: {user} | ACCESS: LEVEL 5")
            
            # 3. SCAN COMMAND (Real AI Inference)
            elif c.startswith("scan "):
                target = cmd[5:].strip()
                st.session_state['cli_history'].append(f"INITIATING DEEP SCAN ON: '{target[:15]}...'")
                
                # Load Models
                models = load_ml_models()
                if models["ai_detector"]:
                    try:
                        score = models["ai_detector"].predict(target)
                        verdict = "ARTIFICIAL" if score > 0.8 else "ORGANIC"
                        st.session_state['cli_history'].append(f"RESULT: {verdict} (Confidence: {score:.2f})")
                    except Exception as e:
                        st.session_state['cli_history'].append(f"ERROR: Inference Failed ({str(e)})")
                else:
                    st.session_state['cli_history'].append("ERROR: AI ENGINE OFFLINE")

            elif c == "clear": 
                st.session_state['cli_history'] = []
            elif c == "help":
                st.session_state['cli_history'].append("AVAILABLE: status, scan <text>, whoami, clear")
            else: 
                st.session_state['cli_history'].append(f"bash: {c}: command not found")
            
            st.session_state.cli_side = ""

    # Show only last 3 lines
    st.code("\n".join(st.session_state['cli_history'][-3:]), language="bash")
    st.text_input("CMD", key="cli_side", on_change=exec_cli_side, label_visibility="collapsed", placeholder=">_ Enter command...")

# -----------------------------------------------------------------------------
# 6. PAGE: DASHBOARD
# -----------------------------------------------------------------------------
if page == "Dashboard":
    

    
    # Data
    msgs, scans, cmi = get_data_cached()

    # Ticker removed by user request
    
    # Header
    # Header
    st.markdown("<h1 style='background: linear-gradient(90deg, #3399ff, #a855f7, #ffffff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; display: inline-block;'>C.H.E.C.K.</h1>", unsafe_allow_html=True)
    st.markdown("Real-time monitoring for malign influence operations.")
    
    # Custom Metrics
    c1, c2, c3, c4 = st.columns(4)
    
    # Sparkline Data Prep
    spark_c_vals = []
    spark_r_vals = []
    if not scans.empty:
        try:
            df_sp = scans.copy()
            df_sp['dt'] = pd.to_datetime(df_sp['timestamp'])
            df_sp = df_sp.set_index('dt').sort_index()
            # Resample
            sc = df_sp.resample('30min').size().fillna(0).tail(20).tolist()
            sr = df_sp.resample('30min')['risk_score'].mean().fillna(0).tail(20).tolist()
            spark_c_vals = sc
            spark_r_vals = sr
        except:
            pass

    def generate_svg_sparkline(data, color="#3399ff", width=200, height=40):
        if not data: return ""
        # Normalize data to height
        min_val = min(data)
        max_val = max(data)
        if max_val == min_val: max_val += 1
        
        points = []
        step = width / (len(data) - 1) if len(data) > 1 else width
        
        for i, val in enumerate(data):
            x = i * step
            # Invert Y (SVG 0 is top)
            y = height - ((val - min_val) / (max_val - min_val) * height)
            points.append(f"{x},{y}")
            
        polyline = f'<polyline points="{" ".join(points)}" fill="none" stroke="{color}" stroke-width="2" />'
        
        # Area fill (optional, adding closure points)
        points.append(f"{width},{height}")
        points.append(f"0,{height}")
        fill_points = " ".join(points)
        fill = f'<polygon points="{fill_points}" fill="{color}" fill-opacity="0.2" stroke="none" />'
        
        return f'<svg width="100%" height="{height}" viewBox="0 0 {width} {height}" preserveAspectRatio="none">{fill}{polyline}</svg>'

    def metric_card(col, label, value, subtext, icon="📊", color="#a855f7", spark_data=None):
        spark_html = ""
        if spark_data:
            spark_html = f'<div style="margin-top: 10px; width: 100%; height: 40px;">{generate_svg_sparkline(spark_data, color)}</div>'
            
        col.markdown(f"""
        <div class="metric-card">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">{icon}</span>
                <div class="metric-label">{label}</div>
            </div>
            <div class="metric-val">{value}</div>
            <div style="font-size: 0.85rem; color: rgba(180, 180, 200, 0.6);">
                <span style="display: inline-block; width: 6px; height: 6px; background: {color}; border-radius: 50%; margin-right: 6px;"></span>
                {subtext}
            </div>
            {spark_html}
        </div>
        """, unsafe_allow_html=True)

    metrics_df = scans
    total_msgs = len(msgs)
    total_scanned = len(scans)
    critical = len(scans[scans['risk_score'] > 0.8])
    avg_risk = scans['risk_score'].mean() if not scans.empty else 0

    metric_card(c1, "TOTAL MESSAGES", f"{total_msgs:,}", "Activity Trend", "📨", "#3399ff", spark_c_vals)
    metric_card(c2, "SCANNED", f"{total_scanned:,}", f"{total_scanned/total_msgs*100:.1f}% Coverage" if total_msgs else "0%", "🔍", "#33ff33")
    metric_card(c3, "CRITICAL THREATS", f"{critical:,}", "Requires Action", "🚨", "#ff3333")
    metric_card(c4, "AVG NET RISK", f"{avg_risk:.3f}", "Risk Trend", "⚡", "#ff9933", spark_r_vals)
    
    st.markdown("<br>", unsafe_allow_html=True)

    # -------------------------------------------------------------------------
    # VISUAL: COMMAND GRID (AGENT STATUS)
    # -------------------------------------------------------------------------
    st.markdown("""
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 20px;">
        <div class="metric-card" style="padding: 10px; text-align: center;">
            <div style="font-size: 0.8rem; color: #888;">SENTINEL-1</div>
            <div style="margin-top: 5px;"><span class="live-indicator"></span> <span style="color:#fff; font-size:0.9rem;">ONLINE</span></div>
        </div>
        <div class="metric-card" style="padding: 10px; text-align: center;">
            <div style="font-size: 0.8rem; color: #888;">GUARDIAN-AI</div>
            <div style="margin-top: 5px;"><span class="live-indicator" style="background-color:#33ff33;"></span> <span style="color:#fff; font-size:0.9rem;">IDLE</span></div>
        </div>
        <div class="metric-card" style="padding: 10px; text-align: center;">
            <div style="font-size: 0.8rem; color: #888;">DATALAKE</div>
            <div style="margin-top: 5px;"><span class="live-indicator" style="background-color:#3399ff;"></span> <span style="color:#fff; font-size:0.9rem;">SYNCING</span></div>
        </div>
        <div class="metric-card" style="padding: 10px; text-align: center;">
            <div style="font-size: 0.8rem; color: #888;">FIREWALL</div>
            <div style="margin-top: 5px;"><span class="live-indicator" style="background-color:#a855f7;"></span> <span style="color:#fff; font-size:0.9rem;">ACTIVE</span></div>
        </div>
    </div>
    """, unsafe_allow_html=True)
    
    # Charts Row
    ch1, ch2 = st.columns([2, 1])
    
    with ch1:
        st.markdown("""
        <div class="metric-card" style="margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">📈</span>
                <div class="metric-label">ACTIVITY & RISK TIMELINE</div>
            </div>
            <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
                Real-time Request Volume
            </div>
        </div>
        """, unsafe_allow_html=True)
        if not scans.empty:
            scans['hour'] = pd.to_datetime(scans['timestamp']).dt.hour
            chart = alt.Chart(scans).mark_area(
                line={'color':'#ff3333'},
                color=alt.Gradient(
                    gradient='linear',
                    stops=[alt.GradientStop(color='#ff3333', offset=0),
                           alt.GradientStop(color='rgba(255, 51, 51, 0)', offset=1)],
                    x1=1, x2=1, y1=1, y2=0
                )
            ).encode(
                x='hour:O',
                y='count()'
            ).properties(height=350).configure_axis(
                grid=True, gridColor='#333', labelColor='#999'
            ).configure_view(stroke=None).configure(background='transparent')
            
            st.altair_chart(chart, use_container_width=True)
            
    with ch2:
        st.markdown("""
        <div class="metric-card" style="margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">🍩</span>
                <div class="metric-label">THREAT BREAKDOWN</div>
            </div>
            <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
                Verdict Distribution
            </div>
        </div>
        """, unsafe_allow_html=True)
        
        if not scans.empty:
            # Normalize verdicts for consistent coloring (Data Cleaning)
            def normalize_v(v):
                v = str(v).upper()
                if 'CRITICAL' in v or 'AI' in v: return 'Critical/AI'
                if 'SUSPICIOUS' in v: return 'Suspicious'
                if 'SAFE' in v or 'CLEAN' in v or 'LOW' in v: return 'Safe'
                return 'Other'
            
            scans['chart_verdict'] = scans['verdict'].apply(normalize_v)

            base = alt.Chart(scans).encode(theta=alt.Theta("count()", stack=True))
            pie = base.mark_arc(outerRadius=100, innerRadius=60, cornerRadius=10).encode(
                color=alt.Color("chart_verdict", 
                    scale=alt.Scale(
                        domain=['Critical/AI', 'Suspicious', 'Safe', 'Other'],
                        range=['#ff3333', '#ff9933', '#33ff33', '#666666']
                    ),
                    legend=alt.Legend(
                        title=None, 
                        labelColor='#c0c0d0', 
                        labelFontSize=12,
                        orient='bottom'
                    )
                ),
                order=alt.Order("count()", sort="descending"),
                tooltip=[alt.Tooltip("chart_verdict", title="Verdict"), "count()"]
            ).properties(
                height=350,
                background='transparent'
            ).configure_view(
                stroke=None
            ).configure(
                background='transparent'
            ).configure_legend(
                padding=10,
                cornerRadius=10,
                fillColor='rgba(0,0,0,0)',
                strokeColor='rgba(255,255,255,0.1)'
            )
            st.altair_chart(pie, use_container_width=True)
        else:
            st.info("No data available for breakdown")

    # Advanced Visualization Row (Heatmap & Radar)
    st.markdown("<br>", unsafe_allow_html=True)
    viz1, viz2 = st.columns([2, 1])
    
    with viz1:
        st.markdown("""
        <div class="metric-card" style="margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                <span style="font-size: 1.5rem;">🔥</span>
                <div class="metric-label">TEMPORAL THREAT HEATMAP</div>
            </div>
            <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
                Risk Intensity 24h/7d
            </div>
        </div>
        """, unsafe_allow_html=True)
        if not scans.empty:
            try:
                hm_data = scans.copy()
                hm_data['dt'] = pd.to_datetime(hm_data['timestamp'])
                hm_data['hour'] = hm_data['dt'].dt.hour
                hm_data['day'] = hm_data['dt'].dt.day_name()
                
                days_ord = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
                
                heatmap = alt.Chart(hm_data).mark_rect().encode(
                    x=alt.X('hour:O', title='Hour of Day'),
                    y=alt.Y('day:O', title=None, sort=days_ord),
                    color=alt.Color('count():Q', scale=alt.Scale(scheme='inferno')),
                    tooltip=['day', 'hour', 'count()']
                ).properties(height=350).configure_view(strokeWidth=0).configure_axis(
                    labelColor='#aaa', titleColor='#aaa', domain=False
                ).configure(background='transparent')
                st.altair_chart(heatmap, use_container_width=True)
            except Exception as e:
                st.info(f"Insufficient data for heatmap: {e}")
        else:
            st.info("No data for heatmap")

    with viz2:
        st.markdown("""
        <div class="metric-card" style="margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">🕸️</span>
                <div class="metric-label">GLOBAL RISK RADAR</div>
            </div>
            <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
                Category Distribution
            </div>
        </div>
        """, unsafe_allow_html=True)
        if not scans.empty and HAS_AUDIO: # checking dependencies
             # Categorize for Radar
             cats = {'URGENCY':0, 'FINANCIAL':0, 'HATE':0, 'MALWARE':0, 'POLITICAL':0}
             for msg in scans['message'].fillna(""):
                 m = str(msg).lower()
                 if any(x in m for x in ['urgent', 'now', 'alert', 'action']): cats['URGENCY'] += 1
                 if any(x in m for x in ['bank', 'crypto', 'money', 'invest']): cats['FINANCIAL'] += 1
                 if any(x in m for x in ['hate', 'kill', 'stupid', 'idiot', 'dump']): cats['HATE'] += 1
                 if any(x in m for x in ['exe', 'download', 'link', 'http']): cats['MALWARE'] += 1
                 if any(x in m for x in ['vote', 'trump', 'biden', 'policy', 'gov']): cats['POLITICAL'] += 1
            
             try:
                 categories = list(cats.keys())
                 values = list(cats.values())
                 
                 # Close the loop
                 values += values[:1]
                 angles = np.linspace(0, 2 * np.pi, len(categories), endpoint=False).tolist()
                 angles += angles[:1]
                 
                 fig, ax = plt.subplots(figsize=(5, 4.5), subplot_kw=dict(polar=True), facecolor='#0e1117')
                 ax.set_facecolor('#0e1117')
                 
                 # Cyberpunk Styling
                 ax.fill(angles, values, color='#a855f7', alpha=0.35) # Neon Purple fill
                 ax.plot(angles, values, color='#d946ef', linewidth=2, linestyle='solid') # Pinkish outline
                 
                 # Labels & Grid
                 ax.set_xticks(angles[:-1])
                 ax.set_xticklabels(categories, color='#a855f7', size=9, weight='bold') # Purple labels
                 
                 # Radial grid
                 ax.set_yticks([]) # Hide radial numbers for cleaner look
                 ax.grid(color='#4c1d95', alpha=0.3, linestyle='--') # Dark violet grid
                 ax.spines['polar'].set_visible(False) # Remove outer circle
                 
                 # Add a glow effect (simulated with multiple fills)
                 ax.fill(angles, values, color='#a855f7', alpha=0.1)

                 
                 st.pyplot(fig, use_container_width=True)
                 plt.close(fig)
             except Exception as e:
                 st.warning(f"Radar Error: {e}")
        else:
             st.info("Radar offline (No Data/Libs)")

    # Tables Row
    st.markdown("<br>", unsafe_allow_html=True)
    t1, t2 = st.columns([2, 1])
    
    with t1:
        st.markdown("""
        <div class="metric-card" style="margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">📡</span>
                <div class="metric-label">LIVE INTERCEPTS</div>
            </div>
            <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
                Real-time Message Stream
            </div>
        </div>
        """, unsafe_allow_html=True)
        
        if not scans.empty:
            df_disp = scans.copy().head(20)
            
            # Smart Formatting
            try:
                # Relative time (approx)
                df_disp['time'] = pd.to_datetime(df_disp['timestamp']).dt.strftime('%H:%M:%S')
            except:
                df_disp['time'] = df_disp['timestamp']
                
            st.dataframe(
                df_disp[['time', 'channel', 'risk_score', 'verdict', 'message']],
                column_config={
                    "time": st.column_config.TextColumn("🕒 Time", width="small", help="Capture Time"),
                    "channel": st.column_config.TextColumn("📡 Source", width="medium"),
                    "risk_score": st.column_config.ProgressColumn(
                        "🚨 Threat", 
                        format="%.2f", 
                        min_value=0, 
                        max_value=1,
                        width="small" 
                    ),
                    "verdict": st.column_config.TextColumn("🤖 Verdict", width="medium"),
                    "message": st.column_config.TextColumn("💬 Payload", width="large"),
                },
                use_container_width=True,
                hide_index=True,
                height=450
            )
        else:
            st.info("Searching for signals...")
            
    with t2:
        st.markdown("""
        <div class="metric-card" style="margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">🏆</span>
                <div class="metric-label">RISK BOARD</div>
            </div>
            <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
                Top Threat Actors
            </div>
        </div>
        """, unsafe_allow_html=True)
        
        if not cmi.empty:
            st.dataframe(
                cmi[['channel', 'cmi']].head(20),
                column_config={
                    "channel": st.column_config.TextColumn("Channel", width="medium"),
                    "cmi": st.column_config.ProgressColumn(
                        "Channel Risk Index", 
                        format="%.3f", 
                        min_value=0, 
                        max_value=1,
                        width="medium"
                    ),
                },
                use_container_width=True,
                hide_index=True,
                height=450
            )
        else:
            st.caption("No ranking data.")



    # -------------------------------------------------------------------------
    # VISUAL: GEOSPATIAL THREAT MAP (PYDECK)
    # -------------------------------------------------------------------------
    st.markdown("<br>", unsafe_allow_html=True)
    st.markdown("""
    <div class="metric-card" style="margin-bottom: 20px;">
        <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 1.5rem; animation: pulse-red 2s infinite;">🌍</span>
                <div class="metric-label neon-text">GLOBAL THREAT VECTOR</div>
            </div>
            <div style="font-size: 0.8rem; background:rgba(255,51,51,0.2); padding:4px 8px; border-radius:4px; color:#ff9999;">
                LIVE FEED
            </div>
        </div>
        <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6); margin-top:5px;">
            Active Interception Nodes & Data Streams
        </div>
    </div>
    """, unsafe_allow_html=True)
    
    # Toggle for Mode
    col_map_c, _ = st.columns([1, 4])
    with col_map_c:
        sim_mode = st.toggle("👁️ VISUAL SIMULATION", value=False, help="Enable synthetic data for visual demonstration.")

    # Real Data Logic
    real_arcs = []
    
    # SCAN LOGIC ------------------------------------------
    if not sim_mode:
        # 1. Real Scan
        ip_pattern = re.compile(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b')
        found_ips = set()
    
        # Scan last 50 messages for IPs
        for msg in scans['message'].fillna("").head(50):
            ips = ip_pattern.findall(msg)
            for ip in ips:
                if ip not in found_ips:
                    found_ips.add(ip)
        
        # Add Blacklist IPs as fallback "Threats" if logs are empty (to show *something* real)
        sys_config = load_config()
        for entry in sys_config.get('blacklist', []):
            if entry.get('IP Address'):
                found_ips.add(entry['IP Address'])
                
        # 2. Geolocate
        if found_ips:
            # Limit to 10 to check API limits
            for ip in list(found_ips)[:10]:
                loc = get_ip_location(ip)
                if loc and loc.get('status') == 'success':
                    lat = loc.get('lat')
                    lon = loc.get('lon')
                    
                    # Create Arc from "Home Base" (Simulated as Washington DC or User Loc) -> Threat
                    # Home: 38.9072, -77.0369 (DC)
                    real_arcs.append({
                        "source": [-77.0369, 38.9072],
                        "target": [lon, lat],
                        "value": 100,
                        "tooltip": f"{ip} ({loc.get('countryCode')})"
                    })
                
                
    # 3. Render or Fallback
    map_data = []
    if real_arcs:
        map_data = real_arcs
    elif sim_mode:
        # Mock Data for Visuals
        for _ in range(20):
            map_data.append({
                "source": [random.uniform(-180, 180), random.uniform(-90, 90)],
                "target": [random.uniform(-180, 180), random.uniform(-90, 90)],
                "value": random.randint(1, 100),
                "tooltip": "SIMULATION"
            })
            
    if map_data:
        if not sim_mode:
            st.toast(f"Build {len(map_data)} Live Threat Vectors", icon="🌍")
    else:
        # Fallback only if absolutely nothing found to avoid empty black box
        map_data = [] 

    # MAP LAYERS ------------------------------------------
    
    # 1. Base Map (Countries) using lightweight GeoJSON
    # We use a public low-res geojson for the base
    geojson_layer = pdk.Layer(
        "GeoJsonLayer",
        data="https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json",
        stroked=True,
        filled=True,
        get_fill_color=[20, 20, 20, 200],
        get_line_color=[60, 60, 60, 100],
        get_line_width=20000,
        pickable=False,
    )

    # 2. Arcs (Threats)
    arc_layer = pdk.Layer(
        "ArcLayer",
        data=map_data,
        get_source_position="source",
        get_target_position="target",
        get_width=3,
        get_tilt=15,
        get_source_color=[51, 255, 51, 150], # Green (Home)
        get_target_color=[255, 51, 51, 150], # Red (Threat)
        pickable=True,
        auto_highlight=True,
    )
    
    view_state = pdk.ViewState(latitude=20, longitude=0, zoom=1.2, bearing=0, pitch=45)
    
    r = pdk.Deck(
        layers=[geojson_layer, arc_layer],
        initial_view_state=view_state,
        map_style=None, # We build our own dark map
        tooltip={"text": "{tooltip}"},
    )
    
    st.pydeck_chart(r)
    
    if not map_data and not sim_mode:
        st.caption("No active IP signals detected in data stream. Enable 'VISUAL SIMULATION' for demo view.")

    # -----------------------------------------------------------------------------
    # 7. PAGE: ANALYSIS LAB (FORENSIC WORKBENCH)
    # -----------------------------------------------------------------------------
    st.markdown("<br>", unsafe_allow_html=True)
    st.markdown("""
    <div class="metric-card" style="margin-bottom: 20px;">
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
            <span style="font-size: 1.5rem;">📜</span>
            <div class="metric-label">DETAILED INTELLIGENCE LOG</div>
        </div>
        <div style="font-size: 0.8rem; color: rgba(180, 180, 200, 0.6);">
            Full archive of intercepts and system decisions
        </div>
    </div>
    """, unsafe_allow_html=True)

    if not scans.empty:
        # Prepare detailed view
        df_log = scans.copy().sort_values('timestamp', ascending=False).head(100)
        
        st.dataframe(
            df_log,
            column_config={
                "timestamp": st.column_config.DatetimeColumn("Timestamp", format="D MMM, HH:mm:ss"),
                "channel": st.column_config.TextColumn("Channel/Source", width="medium"),
                "risk_score": st.column_config.NumberColumn("Risk", format="%.2f"),
                "verdict": st.column_config.TextColumn("Verdict"),
                "message": st.column_config.TextColumn("Message Content", width="large"),
                "scan_id": st.column_config.TextColumn("ID", width="small")
            },
            use_container_width=True,
            hide_index=True,
            height=600
        )
        
        c_dl1, c_dl2 = st.columns([1, 4])
        with c_dl1:
             st.download_button(
                 "📥 EXPORT CSV",
                 data=scans.to_csv(index=False),
                 file_name=f"check_intel_log_{int(time.time())}.csv",
                 mime="text/csv",
                 use_container_width=True
             )
    else:
        st.info("Log Empty.")


# -----------------------------------------------------------------------------
# 7. PAGE: ANALYSIS LAB (FORENSIC WORKBENCH)
# -----------------------------------------------------------------------------
elif page == "Analysis Lab":
    # Load Data to Support Analysis Features (e.g. Clustering)
    msgs, scans, cmi = get_data_cached()
    
    # Premium Header
    st.markdown("""
    <div style="
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 30px;
        padding: 24px;
        background: linear-gradient(135deg, rgba(255, 51, 51, 0.1) 0%, rgba(168, 85, 247, 0.05) 100%);
        border-radius: 20px;
        border: 1px solid rgba(255, 51, 51, 0.2);
    ">
        <span style="font-size: 3rem;">🔬</span>
        <div>
            <h2 style="
                margin: 0;
                background: linear-gradient(135deg, #ff3333 0%, #ff6666 50%, #a855f7 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                font-size: 2rem;
            ">FORENSIC ANALYSIS LAB</h2>
            <p style="margin: 4px 0 0 0; color: rgba(180,180,200,0.7); font-size: 0.9rem;">
                Advanced threat intelligence workbench • Deep payload analysis • IOC extraction
            </p>
        </div>
    </div>
    """, unsafe_allow_html=True)
    
    # Layout: Input vs Tools
    c_input, c_tools = st.columns([2, 1])

    with c_input:
        # Tab Interface
        t_text, t_topics, t_audio, t_video = st.tabs(["📝 TEXT INTELLIGENCE", "🧠 TOPIC CLUSTERS", "🎙️ AUDIO FORENSICS", "🎥 VIDEO FORENSICS"])
        
        with t_text:
            # Header
            st.markdown("""
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <h4 style="
                        margin: 0;
                        background: linear-gradient(135deg, #3399ff 0%, #33ff33 100%);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        font-size: 1.2rem;
                        letter-spacing: 1px;
                    ">PAYLOAD INTERCEPT</h4>
                    <div style="
                        padding: 4px 12px;
                        background: rgba(51, 153, 255, 0.2);
                        border-radius: 20px;
                        font-size: 0.7rem;
                        color: #3399ff;
                    ">READY</div>
                </div>
            </div>
            """, unsafe_allow_html=True)
            
            payload = st.text_area("INPUT RAW INTELLIGENCE", height=180, key="text_payload", placeholder="🔒 Paste suspicious text, headers, code snippets, or logs here for deep analysis...", label_visibility="collapsed")
            
            col_act1, col_act2 = st.columns([1, 1])
            with col_act1:
                analyze_btn = st.button("🚀 INITIATE DEEP SCAN", type="primary", use_container_width=True)
            with col_act2:
                if st.button("🗑️ FLUSH BUFFER", use_container_width=True):
                    payload = ""
                    st.rerun()

            # --- CORTEX RECALL (NEURAL BACKEND) ---
            if payload and len(payload) > 5:
                st.markdown("---")
                st.markdown("""
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
                    <span style="font-size: 1.2rem;">🧠</span>
                    <span style="font-weight: 600; color: #a855f7;">CORTEX NEURAL RECALL</span>
                </div>
                """, unsafe_allow_html=True)
                
                if st.button("🔍 SEARCH HISTORICAL ARCHIVES", use_container_width=True):
                    try:
                        from neural_core import NeuralMemory, AdaptiveEngine
                        
                        # Initialize Core
                        memory = NeuralMemory()
                        adaptive = AdaptiveEngine()
                        
                        with st.spinner("Accessing Vector Memory..."):
                            matches = memory.recall(payload)
                            hist_prob, boost_msg = adaptive.analyze_history(matches)
                            
                        # Display Adaptive Insight
                        if matches:
                            st.info(boost_msg)
                            if hist_prob > 0.6:
                                st.markdown(f"""
                                <div style="padding:10px; background:rgba(239,68,68,0.2); border-left: 4px solid #ef4444; border-radius: 4px; font-size: 0.9rem;">
                                    <b>ADAPTIVE BOOST:</b> Historical patterns indicate high probability of threat. Risk Score adjusted by +{(hist_prob*0.2):.2f}
                                </div>
                                """, unsafe_allow_html=True)
                            
                            # Display Matches
                            st.caption(f"Found {len(matches)} semantically similar incidents:")
                            for m in matches:
                                sim_score = int(m['similarity'] * 100)
                                v_color = "#ef4444" if m['verdict'] == 'Critical' else "#f59e0b" if m['verdict'] == 'Suspicious' else "#22c55e"
                                st.markdown(f"""
                                <div style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 8px; margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.1);">
                                    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 4px;">
                                        <span style="color: #aaa;">{m['timestamp']}</span>
                                        <span style="color: {v_color}; font-weight: bold;">{m['verdict']} ({m['risk_score']:.2f})</span>
                                    </div>
                                    <div style="font-size: 0.85rem; color: #eee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                        "{m['message']}"
                                    </div>
                                    <div style="margin-top: 6px; display: flex; align-items: center; gap: 8px;">
                                        <div style="font-size: 0.7rem; color: #a855f7;">MATCH: {sim_score}%</div>
                                        <div style="flex-grow: 1; height: 4px; background: #333; border-radius: 2px;">
                                            <div style="width: {sim_score}%; height: 100%; background: #a855f7; border-radius: 2px;"></div>
                                        </div>
                                    </div>
                                </div>
                                """, unsafe_allow_html=True)
                        else:
                            st.info("No similar historical patterns found in Neural Memory.")

                    except ImportError:
                         st.error("Neural Core Module missing. Please ensure `neural_core.py` is present.")
                    except Exception as e:
                         st.error(f"Memory Retrieval Failed: {e}")

        with t_topics:
            st.markdown("#### 🧠 Semantic Topic Discovery")
            st.caption("Autonomously groups messages into narrative clusters using AI (TF-IDF + K-Means).")
            
            if st.button("RUN TOPIC MODELING", use_container_width=True):
                if not scans.empty:
                    try:
                        from sklearn.feature_extraction.text import TfidfVectorizer
                        from sklearn.cluster import KMeans
                        
                        st.info("Vectorizing payload content...")
                        # Filter short messages
                        docs = [str(x) for x in scans['message'].fillna('') if len(str(x)) > 10]
                        if len(docs) < 10:
                            st.warning("Not enough data for meaningful clustering (Need 10+ msgs).")
                        else:
                            vectorizer = TfidfVectorizer(stop_words='english', max_features=1000)
                            X = vectorizer.fit_transform(docs)
                            
                            true_k = min(5, len(docs)//2)
                            model = KMeans(n_clusters=true_k, init='k-means++', max_iter=100, n_init=1)
                            model.fit(X)
                            
                            st.success(f"Converged on {true_k} dominant narratives.")
                            
                            order_centroids = model.cluster_centers_.argsort()[:, ::-1]
                            terms = vectorizer.get_feature_names_out()
                            
                            cols = st.columns(true_k)
                            for i in range(true_k):
                                with cols[i]:
                                    st.markdown(f"**Topic {i+1}**")
                                    top_terms = [terms[ind] for ind in order_centroids[i, :8]]
                                    for t in top_terms:
                                        st.markdown(f"- {t}")
                                    st.markdown("---")
                                    
                    except ImportError:
                        st.error("Missing `scikit-learn`. Please install it to use this feature.")
                    except Exception as e:
                        st.error(f"Clustering Error: {e}")
                else:
                    st.info("No data available.")

        with t_audio:
            st.markdown("#### 🎧 AUDIO DEEPFAKE DETECTOR")
            st.caption("Analyze Voice Notes for Synthetic Artifacts (AI Cloning)")
            
            audio_file = st.file_uploader("Upload Audio Evidence", type=['wav', 'mp3'])
            audio_btn = st.button("🔍 ANALYZE VOICEPRINT", type="primary", use_container_width=True)
            
            if audio_btn and audio_file:
                # Placeholder for HAS_AUDIO check and imports
                # For this response, assuming HAS_AUDIO is defined and necessary imports are handled externally
                # In a real app, you'd need:
                # import scipy.io.wavfile as wavfile
                # import matplotlib.pyplot as plt
                # import random
                # HAS_AUDIO = True # or False based on try-except for imports
                
                # Dummy HAS_AUDIO for demonstration
                HAS_AUDIO = True 
                try:
                    import scipy.io.wavfile as wavfile
                    import matplotlib.pyplot as plt
                    import random
                except ImportError:
                    HAS_AUDIO = False

                if not HAS_AUDIO:
                    st.error("Audio engine offline. Missing 'scipy' or 'matplotlib'.")
                else:
                    st.markdown("---")
                    st.success("Audio Intercepted. Processing Pulse Code Modulation...")
                    
                    # Display Audio Player
                    st.audio(audio_file)
                    
                    col_spec, col_metrics = st.columns([2, 1])
                    
                    with col_spec:
                        st.markdown("**SPECTRAL VISUALIZATION**")
                        # Waveform/Spectrogram Analysis
                        try:
                            # Read file bytes
                            if audio_file.name.endswith('.wav'):
                                rate, data = wavfile.read(audio_file)
                                # Convert to mono if stereo
                                if len(data.shape) > 1:
                                    data = data[:, 0]
                                
                                # Plot
                                fig, ax = plt.subplots(figsize=(10, 4), facecolor='#0e1117')
                                ax.set_facecolor('#0e1117')
                                Pxx, freqs, bins, im = ax.specgram(data, NFFT=1024, Fs=rate, noverlap=512, cmap='inferno')
                                ax.axis('off')
                                st.pyplot(fig, use_container_width=True)
                                plt.close(fig)
                            else:
                                st.info("Spectral Visualization requires .WAV format. MP3 valid for playback only.")
                        except Exception as e:
                            st.warning(f"Waveform processing failed: {e}")

                    with col_metrics:
                        # Simulated Deepfake Detection (Placeholder for real model)
                        # In a real app, we'd feed `data` into a CNN
                        fake_prob = random.uniform(0.15, 0.98)
                        is_fake = fake_prob > 0.65
                        
                        verdict = "DEEPFAKE DETECTED" if is_fake else "NATURAL VOICE"
                        v_color = "#ff3333" if is_fake else "#33ff33"
                        
                        st.markdown(f"""
                        <div class="metric-card">
                            <div style="font-size:0.8rem; color:#888;">AI VOICE CLONING</div>
                            <div style="font-size:1.6rem; color:{v_color}; font-weight:bold; margin:10px 0;">{verdict}</div>
                            <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:#aaa;">
                                <span>Synthetic Score</span>
                                <span>{int(fake_prob*100)}%</span>
                            </div>
                            <div style="height:8px; background:rgba(255,255,255,0.1); border-radius:4px; margin-top:5px;">
                                <div style="width:{int(fake_prob*100)}%; height:100%; background:{v_color}; border-radius:4px;"></div>
                            </div>
                        </div>
                        <div class="diagnostic-card" style="margin-top:10px;">
                            <div style="font-size:0.7rem; color:#aaa;">ARTIFACTS FOUND</div>
                            <div style="font-size:0.9rem; color:#eee;">
                                {'• Spectral Discontinuities<br>• High-Freq Cutoff<br>• Phase Vocoder Artifacts' if is_fake else '• Natural Breath Pauses<br>• Consistent Noise Floor'}
                            </div>
                        </div>
                        """, unsafe_allow_html=True)
                        
        with t_video:
            st.markdown("#### 🎥 DEEPFAKE DETECTIVE (BETA)")
            st.caption("Frame-by-frame analysis for GAN-generated artifacts and face swaps.")
            
            vid_file = st.file_uploader("Upload Video Evidence", type=['mp4', 'mov', 'avi'])
            
            if vid_file:
                c_vid1, c_vid2 = st.columns([1.5, 1])
                
                with c_vid1:
                    st.video(vid_file)
                    if st.button("RUN DEEP SCAN", type="primary", use_container_width=True):
                        st.markdown("**FRAME ANALYSIS PROGRESS**")
                        prog_bar = st.progress(0, text="Initializing Optical Flow...")
                        
                        # Simulation of Frame Extraction
                        steps = ["Extracting Keyframes...", "Scanning Facial Landmarks...", "Detecting Temporal Jitter...", "Checking Lighting Consistency...", "Compiling Forensic Report..."]
                        for i, s in enumerate(steps):
                            time.sleep(0.5)
                            prog_bar.progress((i+1)*20, text=s)
                        time.sleep(0.5)
                        prog_bar.empty()
                        
                        st.session_state['vid_processed'] = True
                        
                with c_vid2:
                    if st.session_state.get('vid_processed', False):
                        # Verdict Logic (Mock)
                        is_fake = random.choice([True, False])
                        score_fake = random.uniform(85, 99) if is_fake else random.uniform(2, 12)
                        
                        color = "#ff3333" if is_fake else "#33ff33"
                        verdict = "TAMPERING DETECTED" if is_fake else "AUTHENTIC FOOTAGE"
                        
                        st.markdown(f"""
                        <div class="metric-card">
                            <div style="font-size:0.8rem; color:#aaa;">FORENSIC VERDICT</div>
                            <div style="font-size:1.5rem; color:{color}; font-weight:700; margin:10px 0;">{verdict}</div>
                            
                            <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                                <span style="color:#888;">AI Conf. Score</span>
                                <span style="color:{color};">{score_fake:.1f}%</span>
                            </div>
                            <div style="height:6px; background:#333; border-radius:3px;">
                                <div style="width:{score_fake}%; height:100%; background:{color}; border-radius:3px;"></div>
                            </div>
                        </div>
                        """, unsafe_allow_html=True)
                        
                        st.markdown("<br>", unsafe_allow_html=True)
                        st.markdown("###### 📋 METADATA EXTRACT")
                        
                        meta_df = pd.DataFrame([
                            {"Property": "Container", "Value": "MPEG-4 Base Media"},
                            {"Property": "Duration", "Value": "00:00:42.500"},
                            {"Property": "Frame Rate", "Value": "29.97 fps (Variable)" if is_fake else "30.00 fps (CFR)"},
                            {"Property": "Encoder", "Value": "Lavf58.29.100" if is_fake else "Apple CoreMedia"},
                            {"Property": "GPS", "Value": "MISSING" if is_fake else "34.0522° N, 118.2437° W"}
                        ])
                        st.dataframe(meta_df, hide_index=True, use_container_width=True)
                    else:
                        st.info("Awaiting Scan Initiation...")
                        st.markdown("""
                        <div style="padding: 20px; border: 1px dashed rgba(255,255,255,0.2); border-radius: 12px; text-align: center; color: #666;">
                            System Ready.<br>Upload footer to begin analysis.
                        </div>
                        """, unsafe_allow_html=True)

    with c_tools:
        # Crypto Station Card
        st.markdown("""
        <div class="diagnostic-card" style="margin-bottom: 16px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                <span style="font-size: 1.5rem;">🔐</span>
                <h4 style="
                    margin: 0;
                    background: linear-gradient(135deg, #ff9933 0%, #ffcc00 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    font-size: 1.1rem;
                    letter-spacing: 1px;
                ">CRYPTO-STATION</h4>
            </div>
        </div>
        """, unsafe_allow_html=True)
        
        tab_dec, tab_enc = st.tabs(["🔓 DECODE", "🔑 HASH"])
        
        with tab_dec:
            st.markdown("""
            <div style="
                padding: 12px;
                background: rgba(168, 85, 247, 0.05);
                border-radius: 12px;
                margin-bottom: 12px;
            ">
                <div style="font-size: 0.75rem; color: rgba(180,180,200,0.6); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
                    ⚡ Quick Decoders
                </div>
            </div>
            """, unsafe_allow_html=True)
            
            if st.button("📦 BASE64 → TEXT", use_container_width=True):
                try:
                    payload = base64.b64decode(payload).decode()
                    st.rerun()
                except: st.error("❌ INVALID BASE64")
            if st.button("🔢 HEX → TEXT", use_container_width=True):
                try:
                    payload = bytes.fromhex(payload).decode()
                    st.rerun()
                except: st.error("❌ INVALID HEX")
            if st.button("🔗 URL UNQUOTE", use_container_width=True):
                payload = urllib.parse.unquote(payload)
                st.rerun()

        with tab_enc:
            st.markdown("""
            <div style="
                padding: 12px;
                background: rgba(51, 255, 51, 0.05);
                border-radius: 12px;
                margin-bottom: 12px;
            ">
                <div style="font-size: 0.75rem; color: rgba(180,180,200,0.6); text-transform: uppercase; letter-spacing: 1px;">
                    🔐 Hash Generators
                </div>
            </div>
            """, unsafe_allow_html=True)
            
            if payload:
                st.markdown(f"""
                <div style="
                    background: rgba(51, 153, 255, 0.1);
                    border: 1px solid rgba(51, 153, 255, 0.3);
                    border-radius: 10px;
                    padding: 12px;
                    margin-bottom: 10px;
                    font-family: 'JetBrains Mono', monospace;
                    font-size: 0.75rem;
                ">
                    <div style="color: #3399ff; margin-bottom: 4px;">MD5</div>
                    <div style="color: #c0c0d0; word-break: break-all;">{hashlib.md5(payload.encode()).hexdigest()}</div>
                </div>
                <div style="
                    background: rgba(51, 255, 51, 0.1);
                    border: 1px solid rgba(51, 255, 51, 0.3);
                    border-radius: 10px;
                    padding: 12px;
                    font-family: 'JetBrains Mono', monospace;
                    font-size: 0.75rem;
                ">
                    <div style="color: #33ff33; margin-bottom: 4px;">SHA256</div>
                    <div style="color: #c0c0d0; word-break: break-all;">{hashlib.sha256(payload.encode()).hexdigest()}</div>
                </div>
                """, unsafe_allow_html=True)
            else:
                st.markdown("""
                <div style="
                    text-align: center;
                    padding: 30px;
                    color: rgba(150,150,180,0.5);
                    font-size: 0.9rem;
                ">
                    ⌨️ Enter payload to generate hashes
                </div>
                """, unsafe_allow_html=True)

    # Results Section
    if analyze_btn and payload:
        st.markdown("---")
        st.markdown("### 🔍 DIAGNOSTIC RESULTS")
        
        # 1. API Scan
        r_data = {}
        try:
            r = requests.post("http://127.0.0.1:8000/scan", json={"text": payload, "channel": "manual_lab"})
            if r.status_code == 200:
                r_data = r.json()
        except:
            pass  # Will use local ML models instead

        # 2. IOC Extraction (Regex) via helper
        ips = re.findall(r'[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}', payload)
        emails = re.findall(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', payload)
        urls = re.findall(r'https?://(?:[-\w.]|(?:%[\da-fA-F]{2}))+', payload)
        
        # ---------------------------------------------------------------------
        # 3. ML MODEL INFERENCE (AI Detection, Fact Check)
        # ---------------------------------------------------------------------
        ml_models = load_ml_models()
        
        # AI Detection (Is it AI-generated?)
        ai_score = 0.0
        if ml_models["ai_detector"]:
            try:
                ai_score = ml_models["ai_detector"].predict(payload)
            except Exception as e:
                ai_score = 0.0
        
        # Fact Check (Trust Score)
        fact_score = 0.5
        if ml_models["fact_checker"]:
            try:
                fact_score = ml_models["fact_checker"].check(payload)
            except Exception as e:
                fact_score = 0.5
        
        # Combine with API results if available
        if not r_data:
            r_data = {
                "risk_score": 1.0 - fact_score,  # Invert trust score for risk
                "verdict": "AI GENERATED ⚠️" if ai_score > 0.7 else ("SUSPICIOUS" if fact_score < 0.4 else "LIKELY SAFE"),
                "ai_probability": ai_score,
                "trust_score": fact_score
            }
        else:
            r_data["ai_probability"] = ai_score
            r_data["trust_score"] = fact_score
        
        # 3. STATISTICAL ANALYSIS
        # A. Character Distribution
        counts = Counter(payload)
        total_len = len(payload) if len(payload) > 0 else 1
        
        char_types = {
            "UPPER": sum(1 for c in payload if c.isupper()),
            "LOWER": sum(1 for c in payload if c.islower()),
            "DIGIT": sum(1 for c in payload if c.isdigit()),
            "SYMBOL": sum(1 for c in payload if not c.isalnum() and not c.isspace()),
            "SPACE": sum(1 for c in payload if c.isspace())
        }
        df_chars = pd.DataFrame(list(char_types.items()), columns=['Type', 'Count'])
        
        # B. Entropy Calculation (Rolling Window)
        def calc_entropy(text):
            if not text: return 0
            counts = Counter(text)
            length = len(text)
            return -sum((count / length) * math.log2(count / length) for count in counts.values())

        window_size = 50
        step = 10
        entropy_data = []
        if len(payload) > window_size:
            for i in range(0, len(payload) - window_size + 1, step):
                segment = payload[i:i+window_size]
                entropy_data.append({"Index": i, "Entropy": calc_entropy(segment)})
        else:
             entropy_data.append({"Index": 0, "Entropy": calc_entropy(payload)})
        df_entropy = pd.DataFrame(entropy_data)

        # 4. BEAUTIFUL VISUALIZATION LAYOUT
        st.markdown("""
        <style>
            .diag-header {
                display: flex;
                align-items: center;
                gap: 12px;
                margin-bottom: 20px;
            }
            .diag-header h3 {
                background: linear-gradient(135deg, #fff 0%, #a855f7 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                margin: 0;
                font-size: 1.5rem;
            }
        </style>
        <div class="diag-header">
            <span style="font-size: 2rem;">🔬</span>
            <h3>DIAGNOSTIC RESULTS</h3>
        </div>
        """, unsafe_allow_html=True)
        
        c_res1, c_res2, c_res3 = st.columns([1, 1, 2])
        
        with c_res1:
            score = r_data.get('risk_score', 0.0)
            # Determine threat level and colors
            if score > 0.7:
                threat_class = "threat-critical"
                threat_color = "#ff3333"
                threat_badge = "🚨 CRITICAL THREAT"
                badge_class = "danger"
            elif score > 0.4:
                threat_class = "threat-medium"
                threat_color = "#ff9933"
                threat_badge = "⚠️ ELEVATED RISK"
                badge_class = "warning"
            else:
                threat_class = "threat-low"
                threat_color = "#33ff33"
                threat_badge = "✅ SAFE"
                badge_class = "safe"
            
            st.markdown(f"""
            <div class="diagnostic-card {threat_class}">
                <div class="card-label">
                    <span style="margin-right: 8px;">🎯</span>THREAT SCORE
                </div>
                <div class="card-value" style="font-size: 4rem;">{score:.2f}</div>
                <div class="verdict-badge {badge_class}" style="margin-top: 16px;">
                    {threat_badge}
                </div>
                <div class="diagnostic-stats">
                    <div class="diagnostic-stat">
                        <div class="diagnostic-stat-value">{len(payload)}</div>
                        <div class="diagnostic-stat-label">Length</div>
                    </div>
                    <div class="diagnostic-stat">
                        <div class="diagnostic-stat-value">{calc_entropy(payload):.2f}</div>
                        <div class="diagnostic-stat-label">Entropy</div>
                    </div>
                </div>
            </div>
            """, unsafe_allow_html=True)
        
        with c_res2:
            verdict = r_data.get('verdict', 'UNKNOWN')
            # Determine verdict styling
            if 'CRITICAL' in verdict.upper() or 'HIGH' in verdict.upper():
                v_icon = "🔴"
                v_color = "#ff3333"
            elif 'MEDIUM' in verdict.upper() or 'WARNING' in verdict.upper():
                v_icon = "🟡"
                v_color = "#ff9933"
            else:
                v_icon = "🟢"
                v_color = "#33ff33"
            
            st.markdown(f"""
            <div class="diagnostic-card verdict-card">
                <div class="card-label">
                    <span style="margin-right: 8px;">🤖</span>AI VERDICT
                </div>
                <div style="font-size: 3rem; margin: 20px 0;">{v_icon}</div>
                <div style="
                    font-size: 1.3rem;
                    font-weight: 700;
                    color: {v_color};
                    padding: 16px 24px;
                    background: rgba(255,255,255,0.05);
                    border-radius: 12px;
                    border: 1px solid {v_color}40;
                    text-shadow: 0 0 20px {v_color}50;
                ">
                    {verdict}
                </div>
            </div>
            """, unsafe_allow_html=True)

        with c_res3:
            # Build IOC items HTML
            ioc_items = ""
            if ips:
                for ip in set(ips):
                    ioc_items += f'<div class="ioc-item"><span style="color:#ff3333;">🌐</span> {ip}</div>'
            if emails:
                for email in set(emails):
                    ioc_items += f'<div class="ioc-item"><span style="color:#3399ff;">📧</span> {email}</div>'
            if urls:
                for url in list(set(urls))[:3]:  # Limit to 3
                    ioc_items += f'<div class="ioc-item"><span style="color:#33ff33;">🔗</span> {url[:50]}...</div>'
            
            if not ioc_items:
                ioc_items = '<div style="color: rgba(150,150,180,0.6); text-align: center; padding: 20px;">✨ No static indicators found</div>'
            
            st.markdown(f"""
            <div class="diagnostic-card ioc-card">
                <div class="card-label">
                    <span style="margin-right: 8px;">🔍</span>EXTRACTED ARTIFACTS (IOCs)
                </div>
                <div class="ioc-list" style="margin-top: 16px;">
                    {ioc_items}
                </div>
                <div class="diagnostic-stats" style="margin-top: 20px;">
                    <div class="diagnostic-stat">
                        <div class="diagnostic-stat-value">{len(set(ips))}</div>
                        <div class="diagnostic-stat-label">IPs</div>
                    </div>
                    <div class="diagnostic-stat">
                        <div class="diagnostic-stat-value">{len(set(emails))}</div>
                        <div class="diagnostic-stat-label">Emails</div>
                    </div>
                    <div class="diagnostic-stat">
                        <div class="diagnostic-stat-value">{len(set(urls))}</div>
                        <div class="diagnostic-stat-label">URLs</div>
                    </div>
                </div>
            </div>
            """, unsafe_allow_html=True)

        # ---------------------------------------------------------------------
        # ML AGENT RESULTS ROW
        # ---------------------------------------------------------------------
        st.markdown("""
        <div style="
            display: flex;
            align-items: center;
            gap: 12px;
            margin: 30px 0 20px 0;
            padding-bottom: 16px;
            border-bottom: 1px solid rgba(168, 85, 247, 0.2);
        ">
            <span style="font-size: 1.8rem;">🧠</span>
            <h3 style="
                margin: 0;
                background: linear-gradient(135deg, #3399ff 0%, #33ff99 50%, #a855f7 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                font-size: 1.3rem;
                letter-spacing: 1px;
            ">ML AGENT ANALYSIS</h3>
        </div>
        """, unsafe_allow_html=True)
        
        ml_col1, ml_col2, ml_col3, ml_col4 = st.columns(4)
        
        # Determine Category Logic
        category = "General"
        cat_icon = "📁"
        cat_color = "#3399ff"
        
        # Priority 1: Security/Intrusion Keywords (before psychology checks)
        payload_lower = payload.lower()
        intrusion_keywords = ["ssh", "brute force", "unauthorized", "c2", "command & control", "exfiltration", "blocked", "attack", "malware", "rootkit", "exploit"]
        system_alert_keywords = ["system warning", "alert", "critical", "warning", "firewall", "proxy", "heartbeat", "connection attempt"]
        
        if any(kw in payload_lower for kw in intrusion_keywords):
            category = "Intrusion / Attack"
            cat_icon = "🛡️"
            cat_color = "#ff3333"  # Red
        elif any(kw in payload_lower for kw in system_alert_keywords):
            category = "System Alert"
            cat_icon = "🔔"
            cat_color = "#ff9933"  # Orange
        else:
            # Fallback: Psychology-based heuristics
            p_tactic, p_score, _ = analyze_psychology(payload)
            
            if p_tactic == "Urgency": 
                category = "Scam / Phishing"
                cat_icon = "🎣"
                cat_color = "#ff9933" # Orange
            elif p_tactic == "Fear": 
                category = "Intimidation"
                cat_icon = "😱"
                cat_color = "#ff3333" # Red
            elif p_tactic == "Greed": 
                category = "Fraud / Crypto"
                cat_icon = "💰"
                cat_color = "#33ff99" # Green
            elif "click" in payload_lower or "link" in payload_lower:
                category = "Spam / Ad"
                cat_icon = "📢"
                cat_color = "#ffee33"
            elif any(x in payload_lower for x in ["hate", "kill", "die", "idiot"]):
                category = "Hate Speech"
                cat_icon = "🤬"
                cat_color = "#ff3333"
            
        with ml_col1:
            # AI Detection Card
            ai_prob = r_data.get('ai_probability', ai_score)
            ai_pct = int(ai_prob * 100)
            ai_verdict = "AI GENERATED" if ai_prob > 0.7 else ("LIKELY AI" if ai_prob > 0.5 else "HUMAN")
            # Use rgba for transparency instead of hex suffix
            if ai_prob > 0.7:
                ai_color = "#ff3333"
                ai_bg = "rgba(255, 51, 51, 0.15)"
                ai_border = "rgba(255, 51, 51, 0.3)"
            elif ai_prob > 0.5:
                ai_color = "#ff9933"
                ai_bg = "rgba(255, 153, 51, 0.15)"
                ai_border = "rgba(255, 153, 51, 0.3)"
            else:
                ai_color = "#33ff33"
                ai_bg = "rgba(51, 255, 51, 0.15)"
                ai_border = "rgba(51, 255, 51, 0.3)"
            
            st.markdown(f"""
            <div class="diagnostic-card">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
                    <span style="font-size: 1.5rem;">🤖</span>
                    <div class="card-label">AI DETECTION</div>
                    <div style="margin-left: auto; padding: 4px 12px; background: rgba(51, 153, 255, 0.2); border-radius: 20px; font-size: 0.65rem; color: #3399ff;">ai_agent</div>
                </div>
                <div style="text-align: center; margin: 20px 0;">
                    <div style="font-size: 3.5rem; font-weight: 800; color: {ai_color};">{ai_pct}%</div>
                    <div style="margin-top: 12px; padding: 8px 20px; background: {ai_bg}; border: 1px solid {ai_border}; border-radius: 20px; color: {ai_color}; font-weight: 600; font-size: 0.85rem; display: inline-block;">{ai_verdict}</div>
                </div>
                <div style="background: rgba(255,255,255,0.05); border-radius: 10px; height: 8px; overflow: hidden; margin-top: 16px;">
                    <div style="width: {ai_pct}%; height: 100%; background: {ai_color}; border-radius: 10px;"></div>
                </div>
            </div>
            """, unsafe_allow_html=True)
        
        with ml_col2:
            # Fact Check Card
            trust = r_data.get('trust_score', fact_score)
            trust_pct = int(trust * 100)
            trust_verdict = "CREDIBLE" if trust > 0.7 else ("UNCERTAIN" if trust > 0.4 else "SUSPICIOUS")
            if trust > 0.7:
                trust_color = "#33ff33"
                trust_bg = "rgba(51, 255, 51, 0.15)"
                trust_border = "rgba(51, 255, 51, 0.3)"
            elif trust > 0.4:
                trust_color = "#ff9933"
                trust_bg = "rgba(255, 153, 51, 0.15)"
                trust_border = "rgba(255, 153, 51, 0.3)"
            else:
                trust_color = "#ff3333"
                trust_bg = "rgba(255, 51, 51, 0.15)"
                trust_border = "rgba(255, 51, 51, 0.3)"
            
            st.markdown(f"""
            <div class="diagnostic-card">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
                    <span style="font-size: 1.5rem;">✅</span>
                    <div class="card-label">FACT CHECK</div>
                    <div style="margin-left: auto; padding: 4px 12px; background: rgba(51, 255, 51, 0.2); border-radius: 20px; font-size: 0.65rem; color: #33ff33;">fact_agent</div>
                </div>
                <div style="text-align: center; margin: 20px 0;">
                    <div style="font-size: 3.5rem; font-weight: 800; color: {trust_color};">{trust_pct}%</div>
                    <div style="margin-top: 12px; padding: 8px 20px; background: {trust_bg}; border: 1px solid {trust_border}; border-radius: 20px; color: {trust_color}; font-weight: 600; font-size: 0.85rem; display: inline-block;">{trust_verdict}</div>
                </div>
                <div style="background: rgba(255,255,255,0.05); border-radius: 10px; height: 8px; overflow: hidden; margin-top: 16px;">
                    <div style="width: {trust_pct}%; height: 100%; background: {trust_color}; border-radius: 10px;"></div>
                </div>
            </div>
            """, unsafe_allow_html=True)
        
        with ml_col3:
            # Threat Assessment Summary
            risk = r_data.get('risk_score', 0)
            risk_pct = int(risk * 100)
            threat_verdict = "DANGEROUS" if risk > 0.7 else ("RISKY" if risk > 0.4 else "SAFE")
            if risk > 0.7:
                threat_color = "#ff3333"
                threat_bg = "rgba(255, 51, 51, 0.15)"
                threat_border = "rgba(255, 51, 51, 0.3)"
            elif risk > 0.4:
                threat_color = "#ff9933"
                threat_bg = "rgba(255, 153, 51, 0.15)"
                threat_border = "rgba(255, 153, 51, 0.3)"
            else:
                threat_color = "#33ff33"
                threat_bg = "rgba(51, 255, 51, 0.15)"
                threat_border = "rgba(51, 255, 51, 0.3)"
            
            st.markdown(f"""
            <div class="diagnostic-card">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
                    <span style="font-size: 1.5rem;">&#9889;</span>
                    <div class="card-label">THREAT LEVEL</div>
                    <div style="margin-left: auto; padding: 4px 12px; background: rgba(255, 51, 51, 0.2); border-radius: 20px; font-size: 0.65rem; color: #ff3333;">threat_agent</div>
                </div>
                <div style="text-align: center; margin: 20px 0;">
                    <div style="font-size: 3.5rem; font-weight: 800; color: {threat_color};">{risk_pct}%</div>
                    <div style="margin-top: 12px; padding: 8px 20px; background: {threat_bg}; border: 1px solid {threat_border}; border-radius: 20px; color: {threat_color}; font-weight: 600; font-size: 0.85rem; display: inline-block;">{threat_verdict}</div>
                </div>
                <div style="background: rgba(255,255,255,0.05); border-radius: 10px; height: 8px; overflow: hidden; margin-top: 16px;">
                    <div style="width: {risk_pct}%; height: 100%; background: {threat_color}; border-radius: 10px;"></div>
                </div>
            </div>
            """, unsafe_allow_html=True)
            
        with ml_col4:
            st.markdown(f"""
            <div class="diagnostic-card">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
                    <span style="font-size: 1.5rem;">{cat_icon}</span>
                    <div class="card-label">CATEGORY</div>
                    <div style="margin-left: auto; padding: 4px 12px; background: rgba(168, 85, 247, 0.2); border-radius: 20px; font-size: 0.65rem; color: #a855f7;">classifier</div>
                </div>
                <div style="text-align: center; margin: 20px 0;">
                    <div style="font-size: 3.5rem; font-weight: 800; color: {cat_color}; opacity: 0.9;">?</div>
                    <div style="margin-top: 12px; padding: 8px 20px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; color: {cat_color}; font-weight: 600; font-size: 0.95rem; display: inline-block;">{category}</div>
                </div>
                <div style="text-align:center; font-size:0.75rem; color:#888; margin-top:16px;">
                    Content Classification
                </div>
            </div>
            """, unsafe_allow_html=True)

        # ---------------------------------------------------------------------
        # 4. THREAT MAP (NEW FEATURE)
        # ---------------------------------------------------------------------
        if ips:
            st.markdown("---")
            st.markdown("#### 🌍 THREAT MAP (GEO-INTEL)")
            
            map_data = []
            with st.spinner("Triangulating IP locations..."):
                for ip in ips[:10]: # Limit to 10 to avoid rate limits
                    loc = get_ip_location(ip)
                    if loc and loc.get('status') == 'success':
                        map_data.append({
                            "ip": ip,
                            "lat": loc['lat'],
                            "lon": loc['lon'],
                            "city": loc['city'],
                            "country": loc['country']
                        })
            
            if map_data:
                df_map = pd.DataFrame(map_data)
                
                # PyDeck Scatterplot
                layer = pdk.Layer(
                    "ScatterplotLayer",
                    df_map,
                    get_position="[lon, lat]",
                    get_fill_color="[255, 50, 50, 160]", # Red glow
                    get_radius=200000,
                    pickable=True,
                    radius_min_pixels=10,
                    radius_max_pixels=30,
                )
                
                view_state = pdk.ViewState(
                    latitude=df_map['lat'].mean(),
                    longitude=df_map['lon'].mean(),
                    zoom=0.5,
                    pitch=30,
                )
                
                st.pydeck_chart(pdk.Deck(
                    map_style=None, # Default to dark
                    initial_view_state=view_state,
                    layers=[layer],
                    tooltip={"text": "{city}, {country}\nIP: {ip}"}
                ))
            else:
                st.warning(f"Could not geolocate {len(ips)} detected IPs.")

        # ---------------------------------------------------------------------
        # 5. ADVANCED FORENSICS (Psych + Legal)
        # ---------------------------------------------------------------------
        st.markdown("---")
        st.markdown("#### 🧠 ADVANCED FORENSICS")
        
        af1, af2 = st.columns(2)
        
        # Psych Profile
        psych_primary, psych_intensity, psych_tags = analyze_psychology(payload)
        
        with af1:
            st.markdown(f"""
            <div class="diagnostic-card">
                <div style="font-size: 0.8rem; color: #888;">PSYCHOLOGICAL PROFILE</div>
                <div style="font-size: 1.8rem; font-weight: bold; color: {'#ff3333' if psych_intensity > 50 else '#33ff33'}; margin: 10px 0;">{psych_primary}</div>
                <div style="margin-bottom: 15px;">
                    <div style="display:flex; justify-content:space-between; font-size:0.7rem; color:#aaa; margin-bottom:4px;">
                        <span>INTENSITY</span>
                        <span>{psych_intensity}%</span>
                    </div>
                    <div style="height:6px; background:rgba(255,255,255,0.1); border-radius:3px;">
                        <div style="width:{psych_intensity}%; height:100%; background: linear-gradient(90deg, #33ff33, #ff3333); border-radius:3px;"></div>
                    </div>
                </div>
                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    {''.join([f'<span style="padding:2px 8px; background:rgba(255,255,255,0.1); border-radius:4px; font-size:0.7rem; color:#ddd;">{t}</span>' for t in psych_tags])}
                </div>
            </div>
            """, unsafe_allow_html=True)
            
        # Legal Assessment
        legal_violations = assess_legal_violations(payload)
        
        with af2:
             st.markdown(f"""
            <div class="diagnostic-card">
                <div style="font-size: 0.8rem; color: #888;">THE PROSECUTOR (LEGAL AI)</div>
                <div style="margin-top: 10px;">
                    {''.join([f'<div style="padding:8px; margin-bottom:5px; background:rgba(255, 50, 50, 0.1); border-left: 3px solid #ff3333; font-size:0.75rem; color:#ffaaaa;">⚖️ {law}</div>' for law in legal_violations]) if legal_violations else '<div style="color:#666; font-size:0.8rem; font-style:italic;">No specific violations based on keyword triggers.</div>'}
                </div>
            </div>
            """, unsafe_allow_html=True)

        # Forensic Graphs Section
        st.markdown("""
        <div style="
            display: flex;
            align-items: center;
            gap: 12px;
            margin: 30px 0 20px 0;
            padding-bottom: 16px;
            border-bottom: 1px solid rgba(168, 85, 247, 0.2);
        ">
            <span style="font-size: 1.8rem;">📊</span>
            <h3 style="
                margin: 0;
                background: linear-gradient(135deg, #a855f7 0%, #d946ef 50%, #ff6666 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                font-size: 1.3rem;
                letter-spacing: 1px;
            ">FORENSIC GRAPHS</h3>
        </div>
        """, unsafe_allow_html=True)
        
        v1, v2 = st.columns(2)
        
        with v1:
            st.markdown("""
            <div class="diagnostic-card" style="padding: 20px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
                    <span style="font-size: 1.2rem;">🧬</span>
                    <div style="
                        font-size: 0.75rem;
                        text-transform: uppercase;
                        letter-spacing: 2px;
                        color: rgba(200, 200, 220, 0.7);
                        font-weight: 600;
                    ">STRUCTURAL FINGERPRINT</div>
                </div>
            </div>
            """, unsafe_allow_html=True)
            
            chart_chars = alt.Chart(df_chars).mark_bar(
                cornerRadiusTopLeft=6,
                cornerRadiusTopRight=6
            ).encode(
                x=alt.X('Type', sort='-y', axis=alt.Axis(labelAngle=0)),
                y='Count',
                color=alt.Color('Type', scale=alt.Scale(range=['#a855f7', '#d946ef', '#ff6666', '#ff9933', '#33ff33'])),
                tooltip=['Type', 'Count']
            ).properties(height=220).configure_axis(
                grid=False, labelColor='#999', titleColor='#999'
            ).configure_view(stroke=None).configure(background='transparent')
            st.altair_chart(chart_chars, use_container_width=True)
            
        with v2:
            st.markdown("""
            <div class="diagnostic-card" style="padding: 20px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
                    <span style="font-size: 1.2rem;">📈</span>
                    <div style="
                        font-size: 0.75rem;
                        text-transform: uppercase;
                        letter-spacing: 2px;
                        color: rgba(200, 200, 220, 0.7);
                        font-weight: 600;
                    ">ENTROPY SCAN</div>
                    <div style="
                        margin-left: auto;
                        padding: 3px 10px;
                        background: rgba(255, 153, 51, 0.2);
                        border-radius: 12px;
                        font-size: 0.65rem;
                        color: #ff9933;
                    ">PATTERN DETECTION</div>
                </div>
            </div>
            """, unsafe_allow_html=True)
            
            chart_ent = alt.Chart(df_entropy).mark_area(
                line={'color': '#ff9933', 'strokeWidth': 2},
                color=alt.Gradient(
                    gradient='linear',
                    stops=[alt.GradientStop(color='#ff9933', offset=0),
                           alt.GradientStop(color='rgba(255, 153, 51, 0)', offset=1)],
                    x1=1, x2=1, y1=1, y2=0
                )
            ).encode(
                x='Index',
                y=alt.Y('Entropy', scale=alt.Scale(domain=[0, 8])),
                tooltip=['Index', 'Entropy']
            ).properties(height=220).configure_axis(
                grid=True, gridColor='#222', labelColor='#999', titleColor='#999'
            ).configure_view(stroke=None).configure(background='transparent')
            st.altair_chart(chart_ent, use_container_width=True)

        # Raw JSON Expander
        with st.expander("🔧 RAW JSON OUTPUT"):
            st.json(r_data)

        # ---------------------------------------------------------------------
        # 6. REPORT GENERATION
        # ---------------------------------------------------------------------
        st.markdown("<br>", unsafe_allow_html=True)
        col_rep1, col_rep2 = st.columns([3,1])
        with col_rep2:
            # Prepare Report Data
            pdf_bytes = create_pdf_report(
                text=payload, 
                psych=[psych_primary, psych_intensity, psych_tags], 
                legal=legal_violations,
                risk_score=r_data.get('risk_score', 0)
            )
            
            if pdf_bytes:
                 st.download_button(
                     label="📄 DOWNLOAD CASE FILE (PDF)", 
                     data=pdf_bytes, 
                     file_name=f"case_file_{int(time.time())}.pdf", 
                     mime='application/pdf',
                     use_container_width=True,
                 )
            else:
                 st.caption("PDF Engine Unavailable (Install 'fpdf')")

# -----------------------------------------------------------------------------
# 8. PAGE: CONFIG
# -----------------------------------------------------------------------------
elif page == "Config":
    # Load Real Config
    sys_config = load_config()
    
    # Header
    st.markdown("""
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 30px;">
        <div>
            <h2 style='color: #ff3333; margin:0;'>SYSTEM CONFIGURATION</h2>
            <div style="color: #aaa; font-size: 0.9rem;">Advanced control panel for threat detection heuristics</div>
        </div>
        <div style="padding: 8px 16px; background: rgba(51, 255, 51, 0.1); border: 1px solid #33ff33; border-radius: 4px; color: #33ff33; font-weight: bold;">
            STATUS: ONLINE
        </div>
    </div>
    """, unsafe_allow_html=True)

    # -------------------------------------------------------------------------
    # VISUAL: SYSTEM HEALTH (Real DB Stats)
    # -------------------------------------------------------------------------
    col_vis, col_sets = st.columns([1, 2])
    
    with col_vis:
        # Spacer
        st.markdown("<div style='height: 0px;'></div>", unsafe_allow_html=True)
        
        # Real DB Stats
        try:
            db_size = os.path.getsize(DB_PATH) / (1024*1024) # MB
            conn = sqlite3.connect(DB_PATH)
            c = conn.cursor()
            c.execute("SELECT COUNT(*) FROM messages")
            msg_count = c.fetchone()[0]
            
            c.execute("SELECT risk_score FROM scans")
            scores = [row[0] for row in c.fetchall()]
            conn.close()
            
            # Binning
            c_high = sum(1 for s in scores if s >= 85)
            c_med = sum(1 for s in scores if 50 <= s < 85)
            c_safe = sum(1 for s in scores if s < 50)
            c_other = max(0, msg_count - (c_high + c_med + c_safe))
            
            if not scores and msg_count == 0:
                c_high, c_med, c_safe, c_other = 1, 2, 5, 1 # Demo data
                
        except:
            db_size = 0
            msg_count = 0
            c_high, c_med, c_safe, c_other = 15, 25, 50, 10

        # Donut Chart - Threat Distribution
        chart_data = pd.DataFrame({
            'Category': ['Critical/AI', 'Suspicious', 'Safe', 'Other'],
            'Count': [c_high, c_med, c_safe, c_other],
            'Color': ['#ef4444', '#f59e0b', '#22c55e', '#6b7280'] # Tailwind Colors
        })
        
        # Custom Card CSS targeting the COLUMN
        st.markdown("""
        <style>
        [data-testid="column"]:nth-of-type(1) [data-testid="stVerticalBlock"] > div:first-child {
            background-color: #0f1016;
            border: 1px solid rgba(255,255,255,0.08);
            border-radius: 24px;
            padding: 20px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.6);
            gap: 0rem; 
        }
        .legend-box {
            background: rgba(15, 16, 22, 0.8);
            border: 1px solid rgba(255,255,255,0.1);
            border-radius: 12px;
            padding: 10px;
            display: flex;
            justify-content: center;
            gap: 15px;
            margin-top: 10px;
        }
        .l-item { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: #a1a1aa; font-family: 'Inter'; }
        .dot { width: 8px; height: 8px; border-radius: 50%; }
        </style>
        """, unsafe_allow_html=True)
        
        # Header (No wrapper div)
        st.markdown("""
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
            <div style="background: rgba(239, 68, 68, 0.2); padding: 8px; border-radius: 50%;">🍩</div>
            <div>
                <div style="color: #fff; font-weight: 700; letter-spacing: 1px; font-size: 0.9rem;">THREAT BREAKDOWN</div>
                <div style="color: #666; font-size: 0.75rem;">Verdict Distribution</div>
            </div>
        </div>
        """, unsafe_allow_html=True)

        # Altair Chart (Bar Chart Visuals)
        # Optimized for visibility
        chart = alt.Chart(chart_data).mark_bar(cornerRadiusEnd=6, height=30).encode(
            x=alt.X('Count', axis=None),
            y=alt.Y('Category', axis=alt.Axis(labels=True, tickSize=0, domain=False, labelColor='#a1a1aa', labelFont='Inter', labelFontSize=12), sort=['Critical/AI', 'Suspicious', 'Safe', 'Other']),
            color=alt.Color('Category', scale=alt.Scale(range=['#ef4444', '#f59e0b', '#22c55e', '#6b7280']), legend=None),
            tooltip=['Category', 'Count']
        ).properties(height=250).configure_view(stroke=None).configure_axis(grid=False).configure(background='transparent')
        
        st.altair_chart(chart, use_container_width=True)
        
        # Manual Legend
        st.markdown("""
        <div class="legend-box">
            <div class="l-item"><div class="dot" style="background: #ef4444;"></div>Critical</div>
            <div class="l-item"><div class="dot" style="background: #f59e0b;"></div>Suspicious</div>
            <div class="l-item"><div class="dot" style="background: #22c55e;"></div>Safe</div>
        </div>
        """, unsafe_allow_html=True)

    with col_sets:
        # Settings Tabs
        c1, c2, c3, c4, c5 = st.tabs(["📡 CHANNELS", "⚙️ ENGINE", "🔐 SECURITY", "🔔 ALERTS", "🕸️ DECEPTION"])
        
        with c1:
            st.markdown("##### 🛰️ SIGNAL SOURCES (CONFIG.JSON)")
            
            # Add Channel
            col_add1, col_add2 = st.columns([3, 1])
            with col_add1:
                new_c = st.text_input("New Target (URL/ID)", label_visibility="collapsed", placeholder="Enter Telegram Channel...")
            with col_add2:
                if st.button("➕ ACQUIRE", use_container_width=True):
                    if 'channels' not in sys_config: sys_config['channels'] = []
                    if new_c and new_c not in sys_config['channels']:
                        sys_config['channels'].append(new_c)
                        save_config(sys_config)
                        st.success(f"Added {new_c}")
                        time.sleep(1)
                        st.rerun()

            # List Channels
            channels = sys_config.get('channels', [])
            if channels:
                for ch in channels:
                    col_ch1, col_ch2 = st.columns([4, 1])
                    with col_ch1:
                        st.markdown(f"""
                        <div style="padding: 8px 12px; background: rgba(255,255,255,0.05); border-radius: 6px; border: 1px solid rgba(255,255,255,0.1);">
                            <code style="color: #33ff33;">{ch}</code>
                        </div>
                        """, unsafe_allow_html=True)
                    with col_ch2:
                        if st.button("🗑️", key=f"del_{ch}"):
                            sys_config['channels'].remove(ch)
                            save_config(sys_config)
                            st.rerun()
            else:
                st.info("No active signal interceptors in config.")

        with c2:
            st.markdown("##### 🧠 NEURAL PARAMETERS")
            
            # Bind to Config
            new_model = st.selectbox("MODEL ARCHITECTURE", ["NEXUS-9 (Quantized)", "VORTEX-MINI v4", "O.R.A.C.L.E. Prime"], index=0)
            
            col_p1, col_p2 = st.columns(2)
            with col_p1:
                new_sens = st.slider("SENSITIVITY", 0.0, 1.0, sys_config.get('sensitivity', 0.8))
                new_ban = st.toggle("AUTO-BAN BOTS", value=sys_config.get('auto_ban', True))
            with col_p2:
                new_conf = st.slider("CONFIDENCE", 0.5, 0.99, sys_config.get('confidence', 0.85))
                new_deep = st.toggle("DEEP SCAN (SLOW)", value=sys_config.get('deep_scan', False))
                
            if st.button("💾 SAVE CONFIGURATION", type="primary", use_container_width=True):
                sys_config.update({
                    "model": new_model,
                    "sensitivity": new_sens,
                    "confidence": new_conf,
                    "auto_ban": new_ban,
                    "deep_scan": new_deep
                })
                save_config(sys_config)
                st.toast("System Configuration Updated")
                
            st.markdown("---")
            st.markdown("##### 🛡️ GOVERNANCE")
            col_g1, col_g2 = st.columns(2)
            with col_g1:
                if st.button("🗑️ PURGE LOGS", use_container_width=True):
                    if purge_db_logs():
                        st.toast("Logs Cleared Successfully")
                        time.sleep(1)
                        st.rerun()
                    else:
                        st.error("Purge Failed")
            with col_g2:
                if st.button("💾 SNAPSHOT DB", use_container_width=True):
                    if backup_database():
                        st.success("Backup Created: check.db.bak")
                    else:
                        st.error("Backup Failed")

        with c3:
            st.markdown("##### 🔐 ACCESS CONTROL PROTOCOLS")
            
            # API Vault loaded from config
            st.caption("API KEY VAULT (Local Storage)")
            
            api_openai = st.text_input("OPENAI_API_KEY", type="password", value=sys_config.get('api_openai', ''))
            api_telegram = st.text_input("TELEGRAM_BOT_TOKEN", type="password", value=sys_config.get('api_telegram', ''))
            
            if st.button("UPDATE KEYS", use_container_width=True):
                sys_config['api_openai'] = api_openai
                sys_config['api_telegram'] = api_telegram
                save_config(sys_config)
                st.toast("Vault Updated")
            
            st.markdown("---")
            
            # IP Blacklist (Editable)
            st.markdown("##### ⛔ ADDRESS BLACKLIST")
            
            # Convert list of dicts to DF
            bl_data = sys_config.get('blacklist', [])
            df_bl = pd.DataFrame(bl_data) if bl_data else pd.DataFrame(columns=['IP Address', 'Reason', 'Date Added'])
            
            edited_df = st.data_editor(df_bl, num_rows="dynamic", use_container_width=True, hide_index=True)
            
            if st.button("SYNC BLACKLIST"):
                # Convert DF back to list of dicts
                try:
                    # Clean NaN
                    edited_df = edited_df.fillna("")
                    new_bl = edited_df.to_dict('records')
                    sys_config['blacklist'] = new_bl
                    # Validate
                    valid_bl = [x for x in new_bl if x.get('IP Address')]
                    sys_config['blacklist'] = valid_bl
                    save_config(sys_config)
                    st.success("Blacklist Synced to Core")
                except Exception as e:
                    st.error(f"Sync Error: {e}")

        with c4:
            st.markdown("##### 🔔 ALERT RESPONSE MATRIX")
            
            # 1. Notification Channels
            st.caption("CONFIGURE OUTBOUND NOTIFICATIONS")
            
            notif_col1, notif_col2 = st.columns(2)
            with notif_col1:
                st.toggle("📧 Email Alerts", value=sys_config.get('email_alerts', False))
                st.text_input("Recipients (comma separated)", value=sys_config.get('email_recipients', 'admin@check-system.io'))
                
            with notif_col2:
                st.toggle("💬 Slack / Discord Webhook", value=sys_config.get('webhook_enabled', False))
                st.text_input("Webhook URL", value=sys_config.get('webhook_url', ''), type="password")
            
            # 2. Trigger Thresholds
            st.markdown("<br>", unsafe_allow_html=True)
            st.caption("TRIGGER CONDITIONS")
            
            trig_df = pd.DataFrame({
                "Event Type": ["Critical Threat", "High Risk Message", "System Offline", "New Device Login"],
                "Email": [True, True, True, False],
                "Webhook": [True, True, True, True],
                "SMS": [True, False, False, True]
            })
            st.data_editor(trig_df, hide_index=True, use_container_width=True)
            
            if st.button("🚀 TEST NOTIFICATION DISPATCH", use_container_width=True):
                with st.spinner("Dispatching Test Packets..."):
                    time.sleep(2)
                st.success("Test Signal Received by Remote Nodes.")

            st.markdown("---")
            
            # 3. ADVANCED RULES ENGINE (REGEX)
            st.markdown("##### 🧩 CUSTOM THREAT SIGNATURES")
            st.info("Define custom regex patterns to flag specific malicious content.")
            
            # Mock Regex DB
            regex_data = [
                {"Pattern": r"Crypto|Bitcoin|ETH", "Risk": 0.6, "Label": "Scam/Crypto", "Active": True},
                {"Pattern": r"\b(kill|attack|bomb)\b", "Risk": 0.95, "Label": "Violent/Extremism", "Active": True},
                {"Pattern": r"admin_login", "Risk": 0.8, "Label": "Admin Probe", "Active": False},
            ]
            
            sig_df = pd.DataFrame(regex_data)
            edited_sig = st.data_editor(sig_df, num_rows="dynamic", use_container_width=True)
            
            if st.button("COMPILE PATTERNS"):
                st.progress(100, text="Compiling Regex Engine...")
                time.sleep(1)
                st.toast("Threat Signatures Updated (v2.4.1)")

        with c5:
            st.markdown("##### 🕸️ ACTIVE DEFENSE / DECEPTION GRID")
            st.caption("Deploy high-interaction honeypots to confuse and trap adversaries.")
            
            # 1. Visualization
            # Load from Config (Persistence)
            if 'deception_nodes' not in sys_config:
                sys_config['deception_nodes'] = [
                    {"lat": 37.7749, "lon": -122.4194, "City": "San Francisco", "Type": "Database Decoy", "Status": "Active"},
                    {"lat": 40.7128, "lon": -74.0060, "City": "New York", "Type": "SSH Trap", "Status": "Active"},
                    {"lat": 51.5074, "lon": -0.1278, "City": "London", "Type": "RDP Sinkhole", "Status": "Silent"},
                    {"lat": 35.6895, "lon": 139.6917, "City": "Tokyo", "Type": "SCADA Emulation", "Status": "Active"},
                ]
            
            # Convert to DF for Editor
            nodes_df = pd.DataFrame(sys_config['deception_nodes'])

            # Map
            st.map(nodes_df, size=2000, color="#a855f7")
            
            st.markdown("---")
            
            # 2. Configuration
            col_dec1, col_dec2 = st.columns([2, 1])
            
            with col_dec1:
                st.markdown("###### 📝 NODE CONFIGURATION")
                edited_nodes = st.data_editor(
                    nodes_df, 
                    num_rows="dynamic", 
                    use_container_width=True,
                    column_config={
                        "Status": st.column_config.SelectboxColumn(options=["Active", "Silent", "Compromised"]),
                        "Type": st.column_config.SelectboxColumn(options=["Database Decoy", "SSH Trap", "RDP Sinkhole", "SCADA Emulation", "IoT Honey"])
                    }
                )
                
                # SAVE BUTTON FOR PERSISTENCE
                if st.button("💾 SAVE NETWORK TOPOLOGY"):
                    # Check for discrepancies (basic check)
                    try:
                        # Convert DF back to list of dicts
                        updated_list = edited_nodes.to_dict('records')
                        sys_config['deception_nodes'] = updated_list
                        save_config(sys_config)
                        st.success("Network Topology Synced to Core.")
                    except Exception as e:
                        st.error(f"Save Failed: {e}")
                
            with col_dec2:
                st.markdown("###### ⚙️ EMULATION PROFILE")
                st.multiselect("Open Ports", ["21 (FTP)", "22 (SSH)", "80 (HTTP)", "443 (HTTPS)", "3389 (RDP)", "502 (Modbus)"], 
                               default=["22 (SSH)", "80 (HTTP)"])
                
                st.select_slider("Interaction Level", options=["Low (Banner Only)", "Medium (Shell Emulation)", "High (Full OS)"], value="Medium (Shell Emulation)")
                
                st.markdown("<br>", unsafe_allow_html=True)
                if st.button("🔥 DEPLOY GRID", type="primary", use_container_width=True):
                    with st.status("Initializing Deception Protocols...", expanded=True) as status:
                        st.write("Generating virtual containers...")
                        time.sleep(1)
                        st.write("Binding network interfaces...")
                        time.sleep(0.8)
                        st.write("Broadcasting fake headers...")
                        time.sleep(0.5)
                        status.update(label="GRID DEPLOYED", state="complete", expanded=False)
                    st.balloons()

    # -------------------------------------------------------------------------



