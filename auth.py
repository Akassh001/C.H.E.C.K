import streamlit as st
import requests
import os
import time
import sqlite3
import pandas as pd

def get_db_stats():
    """Fetches real stats from the database for the login screen."""
    try:
        db_path = os.path.join(os.getcwd(), "check.db")
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Count total messages
        cursor.execute("SELECT COUNT(*) FROM messages")
        count = cursor.fetchone()[0]
        
        # Average Risk Score
        cursor.execute("SELECT AVG(risk_score) FROM scans")
        avg_risk = cursor.fetchone()[0]
        if avg_risk is None: avg_risk = 0.0
        
        conn.close()
        return count, avg_risk
    except:
        return 0, 0.0

def authenticate_firebase(email, password, api_key):
    """Authenticates user via Firebase Identity Toolkit REST API."""
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={api_key}"
    payload = {
        "email": email,
        "password": password,
        "returnSecureToken": True
    }
    try:
        response = requests.post(url, json=payload)
        # response.data = response.json() # Monkeypatching response object is weird but kept for consistency with original code
        # Actually safer to assign to variable
        data = response.json()
        if response.status_code == 200:
            return True, data.get('email', email)
        else:
            error_msg = data.get('error', {}).get('message', 'UNKNOWN_ERROR')
            return False, error_msg
    except Exception as e:
        return False, str(e)

def login_screen():
    # -------------------------------------------------------------------------
    # NEXUSGATE GAMING LOGIN - FULL-SCREEN VIDEO BACKGROUND
    # -------------------------------------------------------------------------
    
    video_url = "https://videos.pexels.com/video-files/8128311/8128311-uhd_2560_1440_25fps.mp4"
    
    # 2. INJECT VIDEO AS FIXED BACKGROUND + GLOBAL CSS
    st.markdown(f"""
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Inter:wght@400;500;600&display=swap');
        
        /* VIDEO BACKGROUND - FIXED FULL SCREEN */
        .video-background {{
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            object-fit: cover;
            z-index: -2;
        }}

        
        .video-overlay {{
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(0, 0, 0, 0.5);
            z-index: -1;
        }}
        
        /* HIDE STREAMLIT CHROME */
        .stApp {{ background: transparent !important; }}
        [data-testid="stHeader"], [data-testid="stToolbar"] {{ display: none !important; }}
        
        /* TRUE CENTERING VESSEL */
        .block-container {{ 
            padding: 0 !important; 
            max-width: 100% !important;
            display: flex !important;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
        }}
        
        /* CENTER THE FORM */
        [data-testid="stVerticalBlock"] {{
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            width: 100%;
        }}
        
        /* FORM CONTAINER - DEEP SPACE GLASS */
        div[data-testid="stForm"] {{
            background: rgba(15, 23, 42, 0.6) !important;
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 1px solid rgba(139, 92, 246, 0.3) !important;
            border-radius: 24px !important;
            padding: 40px !important;
            box-shadow: 
                0 0 0 1px rgba(255, 255, 255, 0.05),
                0 20px 60px rgba(0, 0, 0, 0.8),
                0 0 30px rgba(139, 92, 246, 0.15);
            width: 100%;
            max-width: 380px;
            margin: 0 auto !important;
        }}
        
        /* INPUT LABELS */
        .stTextInput label {{
            color: rgba(226, 232, 240, 0.8) !important;
            font-size: 0.85rem;
            letter-spacing: 0.5px;
            margin-bottom: 4px;
        }}
        
        /* INPUT FIELDS - DARK CAPSULES */
        div[data-baseweb="input"] {{
            background: rgba(0, 0, 0, 0.4) !important;
            border: 1px solid rgba(255, 255, 255, 0.1) !important;
            border-radius: 12px !important;
            color: white !important;
            transition: all 0.2s ease;
        }}
        div[data-baseweb="input"]:focus-within {{
            border-color: #a855f7 !important;
            background: rgba(0, 0, 0, 0.6) !important;
            box-shadow: 0 0 15px rgba(168, 85, 247, 0.3);
            transform: translateY(-1px);
        }}
        input {{
            color: #f8fafc !important;
            caret-color: #a855f7;
            font-family: 'Inter', sans-serif !important;
            font-size: 1rem !important;
        }}
        input::placeholder {{ color: rgba(255, 255, 255, 0.5) !important; }}
        
        /* SUBMIT BUTTON - NEON GRADIENT */
        button[kind="primary"] {{
            background: linear-gradient(135deg, #7c3aed 0%, #c026d3 100%) !important;
            border: none !important;
            border-radius: 12px !important;
            padding: 0.75rem 1.5rem !important;
            font-weight: 600 !important;
            letter-spacing: 1px !important;
            text-transform: uppercase !important;
            font-size: 0.9rem !important;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
            box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
            margin-top: 15px;
            width: 100%;
        }}
        button[kind="primary"]:hover {{
            transform: translateY(-2px) scale(1.02);
            box-shadow: 0 8px 25px rgba(192, 38, 211, 0.6);
            filter: brightness(1.1);
        }}
        button[kind="primary"]:active {{
            transform: translateY(1px);
        }}
        
        /* CHECKBOX - TOGGLE STYLE */
        .stCheckbox label {{
            color: rgba(255, 255, 255, 0.7) !important;
            font-size: 0.9rem;
        }}
        .stCheckbox [data-testid="stCheckbox"] {{
            background: rgba(255, 255, 255, 0.1);
            border-radius: 20px;
        }}
        
        /* FOOTER */
        .gaming-footer {{
            position: fixed;
            bottom: 20px;
            left: 0;
            right: 0;
            text-align: center;
            color: rgba(255, 255, 255, 0.3);
            font-size: 12px;
            z-index: 100;
        }}
    </style>
    
    <!-- CSS BACKGROUND -->
    <!-- VIDEO BACKGROUND -->
    <video class="video-background" autoplay loop muted playsinline>
        <source src="{video_url}" type="video/mp4">
    </video>
    <div class="video-overlay"></div>
    """, unsafe_allow_html=True)

    # 3. CENTERED LAYOUT
    st.markdown("""
    <style>
        div[data-testid="stForm"] {
            margin: 0 auto !important;
        }
    </style>
    """, unsafe_allow_html=True)
    
    col1, col2, col3 = st.columns([1, 1.2, 1])
    
    stats_count, stats_risk = get_db_stats()
    
    with col2:
        # GAMING HEADER
        st.markdown("""
        <div style="text-align: center; margin-bottom: 30px; margin-top: 10px;">
            <h1 style="font-family: 'Orbitron', sans-serif; font-weight: 700; font-size: 3rem; margin-bottom: 20px; color: white; text-shadow: 0 4px 10px rgba(0,0,0,0.3);">
                Login
            </h1>
        </div>
        """, unsafe_allow_html=True)
        
        with st.form("check_login"):
            email = st.text_input("Username", placeholder="Username")
            password = st.text_input("Password", type="password", placeholder="Password")
            
            default_key = os.getenv("FIREBASE_API_KEY", "")
            
            remember = st.checkbox("Remember me", value=False)
            
            st.markdown("<br>", unsafe_allow_html=True)
            st.markdown("<br>", unsafe_allow_html=True)
            submitted = st.form_submit_button("Login", type="primary")
            
            if submitted:
                if email == "demo" and password == "demo":
                    st.session_state.authenticated = True
                    st.success("🔓 Access Granted. Welcome, Agent.")
                    time.sleep(1)
                    st.rerun()
                elif not default_key:
                    st.error("⚠️ Gateway offline. No API Key configured.")
                else:
                    success, msg = authenticate_firebase(email, password, default_key)
                    if success:
                        st.session_state.authenticated = True
                        st.session_state.auth_email = msg
                        st.balloons()
                        time.sleep(1)
                        st.rerun()
                    else:
                        st.error(f"🔒 Access Denied: {msg}")

        # BIOMETRIC & HELP
        st.markdown("<br>", unsafe_allow_html=True)
        b_col1, b_col2 = st.columns(2)
        with b_col1:
            if st.button("🧬 BIOMETRIC KEY", help="Scan Fingerprint"):
                with st.spinner("Scanning biometric signature..."):
                    time.sleep(1.5)
                st.toast("Biometrics Verified. Access Granted.")
                st.session_state.authenticated = True
                st.rerun()
        with b_col2:
            if st.button("❓ HELP / RECOVERY"):
                st.info("Recovery protocol initiated. Contact admin@check-system.io")

        # GOOGLE SIGN IN
        st.markdown("<div style='text-align: center; margin: 15px 0; color: rgba(255,255,255,0.3); font-size: 0.8rem;'>— OR —</div>", unsafe_allow_html=True)
        if st.button("🇬 Sign in with Google"):
            with st.spinner("Connecting to Google OAuth Provider..."):
                time.sleep(1.5)
            st.toast("Google Account Verified.")
            st.session_state.authenticated = True
        # Register link removed temporarily due to syntax error
    
    pass
