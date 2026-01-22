"""
Audio Analysis Script for C.H.E.C.K. System
- Transcription via OpenAI Whisper
- Voice Deepfake Detection via audio feature analysis
"""

import sys
import json
import numpy as np
import warnings
warnings.filterwarnings("ignore")

# Audio processing
try:
    import librosa
    LIBROSA_AVAILABLE = True
except ImportError:
    LIBROSA_AVAILABLE = False
    print("Warning: librosa not installed. Install with: pip install librosa", file=sys.stderr)

# Whisper for transcription
try:
    import whisper
    WHISPER_AVAILABLE = True
except ImportError:
    WHISPER_AVAILABLE = False
    print("Warning: whisper not installed. Install with: pip install openai-whisper", file=sys.stderr)


def extract_audio_features(audio_path: str) -> dict:
    """Extract audio features for deepfake detection."""
    if not LIBROSA_AVAILABLE:
        return {"error": "librosa not installed"}
    
    try:
        # Load audio
        y, sr = librosa.load(audio_path, sr=16000, mono=True)
        duration = len(y) / sr
        
        # Extract features
        # 1. MFCC (Mel-frequency cepstral coefficients) - voice fingerprint
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        mfcc_mean = np.mean(mfcc, axis=1).tolist()
        mfcc_std = np.std(mfcc, axis=1).tolist()
        
        # 2. Spectral features
        spectral_centroid = np.mean(librosa.feature.spectral_centroid(y=y, sr=sr))
        spectral_bandwidth = np.mean(librosa.feature.spectral_bandwidth(y=y, sr=sr))
        spectral_rolloff = np.mean(librosa.feature.spectral_rolloff(y=y, sr=sr))
        
        # 3. Zero crossing rate (voice vs noise)
        zcr = np.mean(librosa.feature.zero_crossing_rate(y))
        
        # 4. RMS Energy
        rms = np.mean(librosa.feature.rms(y=y))
        
        # 5. Pitch (fundamental frequency) statistics
        pitches, magnitudes = librosa.piptrack(y=y, sr=sr)
        pitch_values = pitches[magnitudes > np.median(magnitudes)]
        pitch_mean = np.mean(pitch_values) if len(pitch_values) > 0 else 0
        pitch_std = np.std(pitch_values) if len(pitch_values) > 0 else 0
        
        # Deepfake detection heuristics
        # Modern AI-generated audio often has:
        # - Unusually consistent pitch (low std)
        # - Unnatural spectral characteristics
        # - Too-perfect audio (very low noise)
        # - Specific frequency patterns from neural vocoder
        
        deepfake_score = 0.0
        reasons = []
        
        # 1. Check for unnaturally consistent pitch (MORE SENSITIVE)
        if pitch_std < 50 and pitch_mean > 30:
            deepfake_score += 0.20
            reasons.append(f"Consistent pitch (std={pitch_std:.1f})")
        
        if pitch_std < 25:
            deepfake_score += 0.15
            reasons.append("Very low pitch variance")
        
        # 2. Check for narrow spectral bandwidth (AI voices often lack full richness)
        if spectral_bandwidth < 2000:
            deepfake_score += 0.15
            reasons.append(f"Narrow bandwidth ({spectral_bandwidth:.0f}Hz)")
        
        # 3. Check for too-clean audio (AI has no natural background)
        if zcr < 0.05:
            deepfake_score += 0.12
            reasons.append("Very clean audio signal")
        
        # 4. Check MFCC variance (AI voices have more uniform MFCCs)
        mfcc_variance = np.mean(mfcc_std)
        if mfcc_variance < 8:
            deepfake_score += 0.15
            reasons.append(f"Low MFCC variance ({mfcc_variance:.2f})")
        
        # 5. Check spectral rolloff (neural vocoders often have cutoffs)
        if spectral_rolloff < 4500:
            deepfake_score += 0.15
            reasons.append(f"Low spectral rolloff ({spectral_rolloff:.0f}Hz)")
        
        # 6. Check spectral centroid (AI voices often have different tonal center)
        if spectral_centroid < 1800:
            deepfake_score += 0.10
            reasons.append(f"Low spectral centroid ({spectral_centroid:.0f}Hz)")
        
        # 7. RMS energy consistency check (AI audio is often more normalized)
        if rms > 0.01 and rms < 0.15:
            deepfake_score += 0.08
            reasons.append("Suspiciously consistent volume level")
        
        # 8. Short duration with clear speech is suspicious
        if duration < 10 and zcr < 0.06:
            deepfake_score += 0.10
            reasons.append("Short, clean audio clip (common for AI samples)")
        
        deepfake_score = min(deepfake_score, 1.0)
        
        # Determine confidence based on number of indicators
        num_indicators = len(reasons)
        if num_indicators >= 5:
            confidence = "High"
        elif num_indicators >= 3:
            confidence = "Medium"
        else:
            confidence = "Low"
        
        return {
            "duration": round(duration, 2),
            "sample_rate": sr,
            "features": {
                "mfcc_mean": [round(x, 4) for x in mfcc_mean],
                "mfcc_std": [round(x, 4) for x in mfcc_std],
                "spectral_centroid": round(float(spectral_centroid), 2),
                "spectral_bandwidth": round(float(spectral_bandwidth), 2),
                "spectral_rolloff": round(float(spectral_rolloff), 2),
                "zero_crossing_rate": round(float(zcr), 6),
                "rms_energy": round(float(rms), 6),
                "pitch_mean": round(float(pitch_mean), 2),
                "pitch_std": round(float(pitch_std), 2),
            },
            "deepfake_detection": {
                "score": round(deepfake_score * 100, 1),
                "is_likely_fake": deepfake_score > 0.4,  # Lower threshold
                "confidence": confidence,
                "reasons": reasons,
                "indicators_found": num_indicators
            }
        }
    except Exception as e:
        return {"error": str(e)}


def transcribe_audio(audio_path: str, model_size: str = "small") -> dict:
    """Transcribe audio using Whisper."""
    if not WHISPER_AVAILABLE:
        return {"text": "", "error": "whisper not installed"}
    
    try:
        model = whisper.load_model(model_size)
        result = model.transcribe(audio_path)
        
        return {
            "text": result["text"],
            "language": result.get("language", "unknown"),
            "segments": [
                {
                    "start": seg["start"],
                    "end": seg["end"],
                    "text": seg["text"]
                }
                for seg in result.get("segments", [])
            ]
        }
    except Exception as e:
        return {"text": "", "error": str(e)}


def analyze_audio(audio_path: str) -> dict:
    """Full audio analysis: transcription + deepfake detection."""
    result = {
        "transcription": {"text": "", "language": "unknown", "segments": []},
        "audio_features": {},
        "deepfake_detection": {
            "score": 0,
            "is_likely_fake": False,
            "confidence": "Unknown",
            "reasons": []
        }
    }
    
    # Get transcription
    print("Transcribing audio...", file=sys.stderr)
    transcription = transcribe_audio(audio_path)
    result["transcription"] = transcription
    
    # Get audio features and deepfake analysis
    print("Analyzing audio features...", file=sys.stderr)
    features = extract_audio_features(audio_path)
    if "error" not in features:
        result["audio_features"] = features.get("features", {})
        result["deepfake_detection"] = features.get("deepfake_detection", result["deepfake_detection"])
        result["duration"] = features.get("duration", 0)
    
    return result


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No audio file provided"}))
        sys.exit(1)
    
    audio_path = sys.argv[1]
    result = analyze_audio(audio_path)
    print(json.dumps(result, indent=2))
