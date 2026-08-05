import React, { useEffect, useState, useRef } from 'react';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import { io } from 'socket.io-client';
import { Mic, MicOff, Activity } from 'lucide-react';
import { theme } from '../../theme';
import 'regenerator-runtime/runtime';

const ORACLE_ENDPOINT = (import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:3001') + '/oracle';

const OracleInterface = ({ onAction }) => {
  const [socket, setSocket] = useState(null);
  const [response, setResponse] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const {
    transcript,
    listening,
    resetTranscript,
    browserSupportsSpeechRecognition
  } = useSpeechRecognition();

  // Initialize Socket once — reading onAction via ref avoids reconnecting
  // the WebSocket whenever the parent passes a new inline callback.
  useEffect(() => {
    const newSocket = io(ORACLE_ENDPOINT);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Oracle Uplink Established');
    });

    newSocket.on('oracle_response', (data) => {
      console.log('Oracle Response:', data);
      setResponse(data);
      speak(data.text);
      if (data.action && onActionRef.current) {
        onActionRef.current(data.action, data.data);
      }
    });

    return () => newSocket.close();
  }, []);

  // Handle Command Submission (auto-send on pause or keyword could be added, here we use effects)
  // For now, let's auto-send when listening stops
  useEffect(() => {
    if (!listening && transcript) {
      handleSend();
    }
  }, [listening]);


  const handleSend = () => {
    if (!socket || !transcript) return;

    console.log('Transmitting to Oracle:', transcript);
    socket.emit('command', { text: transcript });
    resetTranscript();
  };

  const speak = (text) => {
    setIsSpeaking(true);
    const utterance = new SpeechSynthesisUtterance(text);

    // Select a sci-fi voice if available
    const voices = window.speechSynthesis.getVoices();
    const sciFiVoice = voices.find(v => v.name.includes('Google US English') || v.name.includes('Microsoft Zira')); // Zira is usually good
    if (sciFiVoice) utterance.voice = sciFiVoice;

    utterance.pitch = 0.8; // Lower pitch for authority
    utterance.rate = 1.1;  // Slightly faster

    utterance.onend = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  if (!browserSupportsSpeechRecognition) {
    return null;
  }

  return (
    <div style={{
      position: 'fixed',
      bottom: '30px',
      right: '30px',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      pointerEvents: 'none' // Allow clicks through unless interacting
    }}>
      {/* RESPONSE BUBBLE */}
      {response && (
        <div style={{
          marginBottom: '16px',
          padding: '16px 24px',
          background: 'rgba(3, 39, 42, 0.95)',
          border: `1px solid ${theme.accent.teal}`,
          borderRadius: '12px 12px 0 12px',
          maxWidth: '300px',
          color: theme.text.bright,
          fontFamily: "'Space Mono', monospace",
          fontSize: '0.8rem',
          boxShadow: `0 0 20px ${theme.accent.teal}40`,
          animation: 'fadeInUp 0.3s ease-out',
          pointerEvents: 'auto'
        }}>
          <div style={{ color: theme.accent.teal, fontWeight: 'bold', fontSize: '0.6rem', marginBottom: '4px' }}>
            ORACLE SYSTEM //
          </div>
          {response.text}
        </div>
      )}

      {/* TRANSCRIPT BUBBLE */}
      {listening && transcript && (
        <div style={{
          marginBottom: '10px',
          padding: '8px 16px',
          background: 'rgba(0,0,0,0.6)',
          borderRadius: '20px',
          color: theme.text.dim,
          fontSize: '0.8rem',
          backdropFilter: 'blur(4px)',
          pointerEvents: 'auto'
        }}>
          "{transcript}"
        </div>
      )}

      {/* ACTIVATION BUTTON */}
      <button
        onClick={() => {
          if (listening) {
            SpeechRecognition.stopListening();
          } else {
            SpeechRecognition.startListening();
          }
        }}
        style={{
          width: '60px',
          height: '60px',
          borderRadius: '50%',
          background: listening
            ? `radial-gradient(circle, ${theme.accent.ember} 0%, #000 100%)`
            : isSpeaking
              ? `radial-gradient(circle, ${theme.accent.mimosa} 0%, #000 100%)`
              : `radial-gradient(circle, ${theme.accent.teal} 0%, #000 100%)`,
          border: `2px solid ${listening ? theme.accent.ember : isSpeaking ? theme.accent.mimosa : theme.accent.teal}`,
          boxShadow: `0 0 ${listening || isSpeaking ? '30px' : '10px'} ${listening ? theme.accent.ember : isSpeaking ? theme.accent.mimosa : theme.accent.teal}60`,
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          pointerEvents: 'auto',
          transition: 'all 0.3s ease',
          animation: listening ? 'pulse 1.5s infinite' : 'none'
        }}
      >
        {listening ? <Mic size={24} /> : isSpeaking ? <Activity size={24} /> : <MicOff size={24} />}
      </button>
    </div>
  );
};

export default OracleInterface;
