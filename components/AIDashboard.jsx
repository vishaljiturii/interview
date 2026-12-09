"use client";

import { useEffect, useState, useRef } from 'react';
import { Activity, MessageSquare, Timer, AlertCircle } from 'lucide-react';

export default function AIDashboard({ participantName }) {
  const [sentiment, setSentiment] = useState('Analyzing...');
  const [keywords, setKeywords] = useState(['React', 'System Design']);
  const [transcript, setTranscript] = useState([
    { text: "Hello, can you hear me?", type: 'normal' },
    { text: "Yes, I can hear you perfectly.", type: 'normal' },
  ]);
  const transcriptRef = useRef(null);
  
  // Mock AI Analysis stream
  useEffect(() => {
    const sentiments = ['Positive', 'Neutral', 'Highly Engaged', 'Thoughtful'];
    const possibleKeywords = ['React', 'Next.js', 'WebRTC', 'Architecture', 'Scalability', 'Performance', 'Database', 'Leadership'];
    const dummyPhrases = [
      "I built a scalable microservices architecture.",
      "We used Redis for caching.",
      "The main challenge was state management.",
      "I prefer Server Components in Next.js 14.",
      "Let me explain my thought process on that."
    ];
    
    const interval = setInterval(() => {
      // Update Sentiment
      setSentiment(sentiments[Math.floor(Math.random() * sentiments.length)]);
      
      // Update Keywords
      const currentKeywords = [];
      for(let i=0; i<3; i++) {
        const word = possibleKeywords[Math.floor(Math.random() * possibleKeywords.length)];
        if (!currentKeywords.includes(word)) currentKeywords.push(word);
      }
      setKeywords(currentKeywords);

      // Add to transcript
      setTranscript(prev => {
        const newPhrase = dummyPhrases[Math.floor(Math.random() * dummyPhrases.length)];
        const isHighlight = newPhrase.includes('architecture') || newPhrase.includes('Next.js');
        const newLog = [...prev, { text: newPhrase, type: isHighlight ? 'highlight' : 'normal' }];
        if (newLog.length > 15) newLog.shift(); // Keep it short
        return newLog;
      });
      
    }, 4500);

    return () => clearInterval(interval);
  }, []);

  // Auto-scroll transcript
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [transcript]);

  return (
    <div className="ai-sidebar glass-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid var(--border-glass)', paddingBottom: '1rem', marginBottom: '0.5rem' }}>
        <div style={{ background: 'var(--accent-glow)', padding: '0.5rem', borderRadius: '8px' }}>
          <Activity size={20} color="var(--accent-primary)" />
        </div>
        <h2 style={{ fontSize: '1.25rem', margin: 0 }}>
          AI Monitor: <span style={{ color: 'var(--text-secondary)' }}>{participantName || 'Candidate'}</span>
        </h2>
      </div>
      
      <div className="metric-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertCircle size={18} color="var(--text-secondary)" />
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Current Sentiment</span>
        </div>
        <div className="metric-value" style={{ fontSize: '1.2rem', color: sentiment === 'Positive' || sentiment === 'Highly Engaged' ? 'var(--success)' : 'var(--warning)' }}>
          {sentiment}
        </div>
      </div>

      <div className="metric-card" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
        <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MessageSquare size={18} />
          Detected Keywords
        </span>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {keywords.map((kw, i) => (
            <span key={i} style={{ background: 'var(--accent-glow)', border: '1px solid var(--accent-primary)', padding: '0.25rem 0.75rem', borderRadius: '16px', fontSize: '0.8rem', fontWeight: '500' }}>
              {kw}
            </span>
          ))}
        </div>
      </div>

      {/* Live Transcript Section */}
      <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '0.5rem', marginBottom: '0.25rem' }}>Live Transcription Stream</h3>
      <div className="ai-transcript" ref={transcriptRef}>
        {transcript.map((item, idx) => (
          <div key={idx} className={`transcript-line ${item.type === 'highlight' ? 'highlight' : ''}`}>
            {item.text}
          </div>
        ))}
      </div>

      <div className="metric-card" style={{ marginTop: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Timer size={18} color="var(--text-secondary)" />
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Speaking Time Ratio</span>
        </div>
        <div className="metric-value" style={{ fontSize: '1.2rem' }}>
          45%
        </div>
      </div>
      
      <div style={{ paddingTop: '1rem' }}>
        <button className="btn-danger" style={{ width: '100%', padding: '1rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ width: '8px', height: '8px', background: 'white', borderRadius: '50%', display: 'inline-block' }}></span>
          End & Save Recording
        </button>
      </div>
    </div>
  );
}
