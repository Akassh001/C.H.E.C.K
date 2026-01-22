import streamlit as st
import streamlit.components.v1 as components
import webbrowser
from unittest.mock import MagicMock

# --- 1. SYSTEM CONFIGURATION ---
# Mock webbrowser to prevent server-side browser launch
webbrowser.open = MagicMock()

import antigravity
import io
import contextlib
import sys
import datetime
import requests
import hashlib

st.set_page_config(
    page_title="AETHER GEOHASH",
    page_icon="🌌",
    layout="wide",
    initial_sidebar_state="collapsed"
)

# --- 2. IMMERSIVE 3D BACKGROUND (THREE.JS) ---
# We inject a Three.js scene with a flowing particle wave.
# This provides the "best animation" requested.

immersive_html = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
    <style>
        body, html { margin: 0; padding: 0; overflow: hidden; background-color: #000; }
        #canvas-container { width: 100vw; height: 100vh; display: block; }
    </style>
</head>
<body>
    <div id="canvas-container"></div>
    <script type="x-shader/x-vertex" id="vertexshader">
        attribute float scale;
        void main() {
            vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
            gl_PointSize = scale * ( 300.0 / - mvPosition.z );
            gl_Position = projectionMatrix * mvPosition;
        }
    </script>
    <script type="x-shader/x-fragment" id="fragmentshader">
        uniform vec3 color;
        void main() {
            if ( length( gl_PointCoord - vec2( 0.5, 0.5 ) ) > 0.475 ) discard;
            gl_FragColor = vec4( color, 1.0 );
        }
    </script>
    <script>
        let scene, camera, renderer, particles, count = 0;
        let mouseX = 0, mouseY = 0;
        let windowHalfX = window.innerWidth / 2;
        let windowHalfY = window.innerHeight / 2;

        function init() {
            const container = document.getElementById('canvas-container');
            camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 10000);
            camera.position.z = 1000;

            scene = new THREE.Scene();

            const numParticles = 10000;
            const positions = new Float32Array(numParticles * 3);
            const scales = new Float32Array(numParticles);

            let i = 0, j = 0;
            for (let ix = 0; ix < 100; ix++) {
                for (let iy = 0; iy < 100; iy++) {
                    positions[i] = ix * 50 - 2500; // x
                    positions[i + 1] = 0;          // y
                    positions[i + 2] = iy * 50 - 2500; // z
                    scales[j] = 1;
                    i += 3;
                    j++;
                }
            }

            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geometry.setAttribute('scale', new THREE.BufferAttribute(scales, 1));

            const material = new THREE.ShaderMaterial({
                uniforms: {
                    color: { value: new THREE.Color(0x60a5fa) } // Light Blue
                },
                vertexShader: document.getElementById('vertexshader').textContent,
                fragmentShader: document.getElementById('fragmentshader').textContent
            });

            particles = new THREE.Points(geometry, material);
            scene.add(particles);

            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setPixelRatio(window.devicePixelRatio);
            renderer.setSize(window.innerWidth, window.innerHeight);
            container.appendChild(renderer.domElement);

            document.addEventListener('mousemove', onDocumentMouseMove, false);
            window.addEventListener('resize', onWindowResize, false);
            animate();
        }

        function onWindowResize() {
            windowHalfX = window.innerWidth / 2;
            windowHalfY = window.innerHeight / 2;
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }

        function onDocumentMouseMove(event) {
            mouseX = event.clientX - windowHalfX;
            mouseY = event.clientY - windowHalfY;
        }

        function animate() {
            requestAnimationFrame(animate);
            render();
        }

        function render() {
            camera.position.x += (mouseX - camera.position.x) * .05;
            camera.position.y += (-mouseY - camera.position.y) * .05;
            camera.lookAt(scene.position);

            const positions = particles.geometry.attributes.position.array;
            const scales = particles.geometry.attributes.scale.array;

            let i = 0, j = 0;
            for (let ix = 0; ix < 100; ix++) {
                for (let iy = 0; iy < 100; iy++) {
                    positions[i + 1] = (Math.sin((ix + count) * 0.3) * 50) +
                                       (Math.sin((iy + count) * 0.5) * 50);
                    scales[j] = (Math.sin((ix + count) * 0.3) + 1) * 5 +
                                (Math.sin((iy + count) * 0.5) + 1) * 5;
                    i += 3;
                    j++;
                }
            }
            particles.geometry.attributes.position.needsUpdate = true;
            particles.geometry.attributes.scale.needsUpdate = true;
            count += 0.1;
            renderer.render(scene, camera);
        }
        
        init();
    </script>
</body>
</html>
"""
components.html(immersive_html, height=0, width=0)

# --- 3. AESTHETIC CSS STYLING ---
st.markdown("""
<style>
    /* KEYFRAMES FOR ENTRANCE ANIMATIONS */
    @keyframes fadeInUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
    }
    
    @keyframes pulse {
        0% { box-shadow: 0 0 0 0 rgba(96, 165, 250, 0.4); }
        70% { box-shadow: 0 0 0 10px rgba(96, 165, 250, 0); }
        100% { box-shadow: 0 0 0 0 rgba(96, 165, 250, 0); }
    }

    /* GLOBAL SETUP */
    @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@200;400;600&family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap');
    
    .stApp {
        background: transparent !important;
    }
    
    iframe[title="streamlit_components.v1.components.html"] {
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: -1;
    }
    
    /* UNIVERSAL TYPOGRAPHY */
    h1, h2, h3, h4, .stMarkdown {
        font-family: 'Montserrat', sans-serif !important;
        color: white !important;
    }
    
    code, .stCode {
        font-family: 'Space Mono', monospace !important;
    }
    
    /* GLASSMORPHISM CONTAINERS */
    .stNumberInput, .stDateInput, .stTextInput {
        animation: fadeInUp 0.8s ease-out forwards;
    }
    
    div[data-testid="stExpander"], div[data-testid="stForm"] {
        background: rgba(255, 255, 255, 0.03);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 16px;
        box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
        padding: 20px;
        animation: fadeInUp 1s ease-out forwards;
    }

    /* INPUT STYLING */
    .stNumberInput input, .stTextInput input, .stDateInput input {
        background: rgba(0, 0, 0, 0.4) !important;
        border: 1px solid rgba(255, 255, 255, 0.1) !important;
        border-radius: 8px !important;
        color: #fff !important;
        padding: 10px !important;
        font-family: 'Space Mono', monospace;
        transition: all 0.3s ease;
    }
    
    .stNumberInput input:focus, .stTextInput input:focus {
        border-color: #60a5fa !important;
        background: rgba(0, 0, 0, 0.7) !important;
        box-shadow: 0 0 20px rgba(96, 165, 250, 0.2);
    }
    
    /* BUTTONS */
    .stButton button {
        background: linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%);
        color: white !important;
        border: none;
        border-radius: 30px;
        padding: 12px 30px;
        font-weight: 600;
        font-family: 'Montserrat', sans-serif;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        transition: all 0.3s ease;
        animation: pulse 2s infinite;
    }
    
    .stButton button:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 30px rgba(59, 130, 246, 0.4);
    }
    
    /* TITLE STYLING */
    .aesthetic-title {
        font-size: 3.5rem;
        font-weight: 200;
        text-align: center;
        background: linear-gradient(to right, #fff, #94a3b8);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        margin-bottom: 30px;
        animation: fadeInUp 0.8s ease-out;
    }
    
    /* CUSTOM CARD CLASS */
    .glass-card {
        background: rgba(255, 255, 255, 0.05);
        backdrop-filter: blur(10px);
        border-radius: 20px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 30px;
        text-align: center;
        margin-top: 20px;
        animation: fadeInUp 0.5s ease-out;
    }

</style>
""", unsafe_allow_html=True)

# --- 4. UTILITY ---
@st.cache_data(ttl=3600)
def get_djia(date_s):
    try:
        r = requests.get(f"http://geo.crox.net/djia/{date_s}", timeout=5)
        r.raise_for_status()
        return r.text.strip()
    except: return None

# --- 5. UI LAYOUT ---

st.markdown('<h1 class="aesthetic-title">A E T H E R</h1>', unsafe_allow_html=True)
st.markdown("<p style='text-align: center; color: #94a3b8; letter-spacing: 3px; margin-top: -20px; margin-bottom: 50px;'>QUANTUM POSITIONING INTERFACE</p>", unsafe_allow_html=True)

# Glass Container for Inputs
with st.container():
    c1, c2, c3 = st.columns([1, 1, 1])
    with c1:
        lat = st.number_input("LATITUDE", value=13, format="%d")
    with c2:
        lon = st.number_input("LONGITUDE", value=80, format="%d")
    with c3:
        target = st.date_input("TEMPORAL LOCUS", datetime.date.today())

st.markdown("<br>", unsafe_allow_html=True)

# Fetch DJIA
djia = get_djia(target.strftime("%Y-%m-%d"))
if not djia:
    djia = st.text_input("ORACLE UNREACHABLE // ENTER MANUAL ENTROPY", "12345.67")
else:
    st.markdown(f"<div style='text-align: center; font-family: Space Mono; color: #60a5fa; font-size: 0.8rem;'>ORACLE SYNCED: {djia}</div>", unsafe_allow_html=True)

st.markdown("<br>", unsafe_allow_html=True)

# Centered Button
col_btn1, col_btn2, col_btn3 = st.columns([1, 1, 1])
with col_btn2:
    run = st.button("MANIFEST PROBABILITY", use_container_width=True)

if run:
    if not djia:
        st.error("Entropy required to collapse wave function.")
        st.stop()
        
    seed = f"{target.strftime('%Y-%m-%d')}-{djia}"
    
    # Calculation
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        if hasattr(antigravity, 'geohash'):
            antigravity.geohash(float(lat), float(lon), seed.encode('utf-8'))
        else:
            # Fallback
            h = hashlib.md5(seed.encode('utf-8')).hexdigest()
            p, q = [('%f' % int(x, 16)) for x in (h[:16], h[16:])]
            print('%d.%s %d.%s' % (lat, p[2:], lon, q[2:]))
            
    res = out.getvalue().strip()
    
    if res:
        parts = res.split()
        flat, flon = float(parts[0]), float(parts[1])
        
        st.markdown(f"""
        <div class="glass-card">
            <h3 style="color: #60a5fa !important;">LOCUS ACQUIRED</h3>
            <div style="font-size: 3rem; font-family: 'Space Mono'; color: white; margin: 20px 0;">
                {flat:.4f} <span style="color: #94a3b8; font-size: 1.5rem;">/</span> {flon:.4f}
            </div>
            <a href="https://www.google.com/maps/search/?api=1&query={flat},{flon}" target="_blank" style="color: #60a5fa; text-decoration: none; border-bottom: 1px solid #60a5fa; padding-bottom: 5px; font-family: 'Montserrat'; text-transform: uppercase; font-size: 0.8rem; letter-spacing: 2px;">
                Initialize Visual Link
            </a>
        </div>
        """, unsafe_allow_html=True)
        
        st.markdown("<br>", unsafe_allow_html=True)
        
        m_col1, m_col2, m_col3 = st.columns([1, 2, 1])
        with m_col2:
            st.map([{"lat": flat, "lon": flon}], zoom=10, use_container_width=True)
            
        with st.expander("QUANTUM LOGS"):
            st.code(f"SEED: {seed}\nHASH: {hashlib.md5(seed.encode()).hexdigest()}", language="bash")



