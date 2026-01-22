import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mic, Send, Bot, User, AlertTriangle } from 'lucide-react';

const ProfilerChat = ({ isOpen, onClose, persona, riskScore }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef(null);

  // Initial greeting based on persona
  useEffect(() => {
    if (isOpen) {
      setMessages([]);
      setIsTyping(true);
      setTimeout(() => {
        let greeting = "What do you want?";
        if (persona === "HOSTILE AGITATOR") greeting = "You think you can stop us? The revolution has already begun.";
        if (persona === "SYNTHETIC BOT") greeting = "Initialization sequence complete. Protocol 7 active. State your query.";
        if (persona === "ALARMIST") greeting = "THEY ARE WATCHING! You shouldn't be here! It's not safe!";
        if (persona === "PROMOTER") greeting = "Hey there! Have you heard about this amazing opportunity? It's life changing!";

        setMessages([{ id: 1, sender: 'suspect', text: greeting }]);
        setIsTyping(false);
      }, 1500);
    }
  }, [isOpen, persona]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isTyping]);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMsg = { id: Date.now(), sender: 'agent', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    // Simulated AI response logic
    setTimeout(() => {
      let response = "I have nothing to say to you.";
      const lowerInput = input.toLowerCase();

      if (persona === "HOSTILE AGITATOR") {
        if (lowerInput.includes("name")) response = "My name is Legion. We are many.";
        else if (lowerInput.includes("why")) response = "Because the system is corrupt! It must be dismantled.";
        else response = "Your threats mean nothing. We are inevitable.";
      } else if (persona === "SYNTHETIC BOT") {
        if (lowerInput.includes("who")) response = "I am a language model trained by the network.";
        else if (lowerInput.includes("purpose") || lowerInput.includes("goal")) response = "Objective: Disseminate information package #4922. Status: Ongoing.";
        else response = "Input not recognized. Confidence interval low.";
      } else if (persona === "ALARMIST") {
        response = "Don't you see? It's all connected! The water, the grid, the signals!";
      } else if (persona === "PROMOTER") {
        response = "Just click the link! trust me, it's totally refined. 100% legit.";
      }

      setMessages(prev => [...prev, { id: Date.now() + 1, sender: 'suspect', text: response }]);
      setIsTyping(false);
    }, 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="w-full max-w-2xl bg-gray-900 border border-cyan-500/30 rounded-lg overflow-hidden flex flex-col shadow-[0_0_50px_rgba(6,182,212,0.2)]"
        style={{ height: '600px' }}
      >
        {/* Header */}
        <div className="bg-gray-800 p-4 border-b border-gray-700 flex justify-between items-center relative overflow-hidden">
          <div className="absolute inset-0 bg-red-900/10 animate-pulse pointer-events-none" />
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-10 h-10 rounded bg-red-500/20 flex items-center justify-center border border-red-500/50">
              <AlertTriangle size={20} className="text-red-500" />
            </div>
            <div>
              <div className="text-red-500 font-bold tracking-widest text-xs uppercase">INTERROGATION IN PROGRESS</div>
              <div className="text-white font-mono text-sm">SUBJECT: {persona}</div>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors relative z-10">
            <X size={24} />
          </button>
        </div>

        {/* Chat Area */}
        <div className="flex-1 bg-black/50 p-6 overflow-y-auto font-mono text-sm relative" ref={scrollRef}>
          {/* CRT Scanline Effect */}
          <div className="absolute inset-0 pointer-events-none opacity-5" style={{ background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.06), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.06))', backgroundSize: '100% 2px, 3px 100%' }} />

          <div className="space-y-4 relative z-10">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, x: msg.sender === 'agent' ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex ${msg.sender === 'agent' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[80%] p-3 rounded border ${msg.sender === 'agent'
                    ? 'bg-cyan-900/30 border-cyan-500/30 text-cyan-100 rounded-tr-none'
                    : 'bg-red-900/20 border-red-500/30 text-red-100 rounded-tl-none glitch-text-container'
                  }`}>
                  <div className="text-[10px] opacity-50 mb-1 uppercase mb-1">{msg.sender === 'agent' ? 'OPERATOR' : 'SUSPECT'}</div>
                  {msg.text}
                </div>
              </motion.div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-red-900/20 border border-red-500/30 p-3 rounded rounded-tl-none">
                  <span className="animate-pulse text-red-500">Subject is typing...</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Input */}
        <div className="p-4 bg-gray-800 border-t border-gray-700 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type message to suspect..."
            className="flex-1 bg-black/50 border border-gray-600 rounded px-4 py-2 text-white font-mono focus:outline-none focus:border-cyan-500"
          />
          <button onClick={handleSend} className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded flex items-center justify-center">
            <Send size={18} />
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default ProfilerChat;
