"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, MicOff, Video as Camera, VideoOff, MonitorUp, MessageSquare, ShieldCheck, Info, X, ClipboardList, Save, Loader2, LogOut, Minimize2 } from 'lucide-react';
import { LiveKitRoom, RoomAudioRenderer, useTracks, ParticipantTile, GridLayout, useLocalParticipant, useRemoteParticipants, useChat, useDisconnectButton } from '@livekit/components-react';
import { Track } from 'livekit-client';
import '@livekit/components-styles';
import fixWebmDuration from 'fix-webm-duration';
import AntiCheat from '@/components/AntiCheat';

export default function VideoRoom({ roomId, role = 'Candidate', displayName, initialMic = true, initialCam = true }) {
  const [token, setToken] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const resp = await fetch(
          `/api/livekit/token?room=${roomId}&username=${displayName || role}`
        );
        const data = await resp.json();
        if (data.token) {
          setToken(data.token);
        } else {
          console.error("No token returned");
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [roomId, role, displayName]);

  if (token === "") {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', color: 'var(--text-secondary)' }}>
        <Loader2 className="animate-spin" size={48} style={{ animation: 'spin 1s linear infinite' }} />
        <span style={{ marginLeft: '1rem' }}>Connecting to secure room...</span>
        <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <LiveKitRoom
      video={initialCam}
      audio={initialMic}
      token={token}
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      data-lk-theme="default"
      style={{ height: '100vh' }}
    >
      <VideoRoomInner roomId={roomId} role={role} />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

function VideoRoomInner({ roomId, role }) {
  const chatEndRef = useRef(null);
  const notesTextareaRef = useRef(null);
  const chatInputRef = useRef(null);
  
  const [isSystemDialogExpected, setIsSystemDialogExpected] = useState(false);
  const [candidateViolations, setCandidateViolations] = useState(0);
  const [globalSettings, setGlobalSettings] = useState({ antiCheat: true });

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.antiCheat !== 'undefined') {
          setGlobalSettings(data);
        }
      })
      .catch(console.error);
  }, []);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [isLocalMinimized, setIsLocalMinimized] = useState(false);
  
  const [notes, setNotes] = useState('');
  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (role === 'Candidate') {
      fetch(`/api/interviews/room/${roomId}`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'JOIN' })
      }).catch(console.error);
    }
  }, [role, roomId]);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const res = await fetch(`/api/interviews/room/${roomId}`);
        const data = await res.json();
        if (data.interview?.notes) {
          setNotes(data.interview.notes);
        }
        if (data.interview?.violations !== undefined) {
          setCandidateViolations(data.interview.violations);
        }
      } catch (err) {
        console.error('Failed to fetch initial notes', err);
      }
    };
    fetchNotes();
  }, [roomId]);

  // Auto-save notes to database
  useEffect(() => {
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }
    
    const timeoutId = setTimeout(async () => {
      try {
        await fetch(`/api/interviews/room/${roomId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes })
        });
      } catch (err) {
        console.error('Failed to auto-save notes:', err);
      }
    }, 1000);
    
    return () => clearTimeout(timeoutId);
  }, [notes, roomId]);
  
  const [chatInput, setChatInput] = useState('');

  // LiveKit Hooks
  const { localParticipant } = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const { send, chatMessages } = useChat();
  
  const handleViolation = useCallback(() => {
    fetch(`/api/interviews/room/${roomId}`, { method: 'POST' })
      .then(res => res.json())
      .then(data => {
        if (data.violations !== undefined) {
          setCandidateViolations(data.violations);
          if (send) send(`SYSTEM_VIOLATION:${data.violations}`).catch(() => {});
        }
      })
      .catch(console.error);
  }, [roomId, send]);

  const handleAIStatusChange = useCallback((status) => {
    try {
      if (send) {
        send(`SYSTEM_AISTATUS:${status}`).catch(() => {
          // Ignore LiveKit connection errors
        });
      }
    } catch(e) {}
  }, [send]);

  const [remoteViolations, setRemoteViolations] = useState(0);
  const [remoteAIStatus, setRemoteAIStatus] = useState('Initializing AI');

  useEffect(() => {
    if (role === 'Interviewer') {
      const latestViolation = chatMessages
        .filter(m => m.message.startsWith('SYSTEM_VIOLATION:'))
        .pop();
        
      if (latestViolation) {
         if (globalSettings.antiCheat !== false) {
           setRemoteViolations(parseInt(latestViolation.message.split(':')[1]));
         }
      }

      const latestAIStatus = chatMessages
        .filter(m => m.message.startsWith('SYSTEM_AISTATUS:'))
        .pop();
        
      if (latestAIStatus) {
         setRemoteAIStatus(latestAIStatus.message.replace('SYSTEM_AISTATUS:', ''));
      }
    }
  }, [chatMessages, role, globalSettings]);

  const displayMessages = chatMessages.filter(m => !m.message.startsWith('SYSTEM_VIOLATION:') && !m.message.startsWith('SYSTEM_AISTATUS:'));
  
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
    { source: Track.Source.Microphone, withPlaceholder: false }
  ]);

  const localTracks = tracks.filter(t => t.participant.identity === localParticipant?.identity);
  const remoteTracks = tracks.filter(t => t.participant.identity !== localParticipant?.identity);

  const micEnabled = localParticipant?.isMicrophoneEnabled;
  const camEnabled = localParticipant?.isCameraEnabled;
  const screenEnabled = localParticipant?.isScreenShareEnabled;

  // Scroll chat to bottom when new messages arrive
  useEffect(() => {
    if (isChatOpen && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatOpen]);

  const [isRecording, setIsRecording] = useState(false);
  

  const mediaRecorderRef = useRef(null);
  const recordedChunks = useRef([]);
  const recordingStartTime = useRef(0);

  const toggleRecording = async () => {
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    try {
      let stream;
      try {
        if (setIsSystemDialogExpected) setIsSystemDialogExpected(true);
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: 'browser' },
          audio: true
        });
      } finally {
        if (setIsSystemDialogExpected) setTimeout(() => setIsSystemDialogExpected(false), 500);
      }

      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      mediaRecorderRef.current = recorder;
      recordedChunks.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunks.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunks.current, { type: 'video/webm' });
        const duration = Date.now() - recordingStartTime.current;
        
        fixWebmDuration(blob, duration, (fixedBlob) => {
          const url = URL.createObjectURL(fixedBlob);
          const a = document.createElement('a');
          document.body.appendChild(a);
          a.style = 'display: none';
          a.href = url;
          a.download = `interview_recording_${roomId}.webm`;
          a.click();
          window.URL.revokeObjectURL(url);
          
          stream.getTracks().forEach(track => track.stop());
          setIsRecording(false);
        });
      };

      stream.getVideoTracks()[0].onended = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      };

      recorder.start(1000);
      recordingStartTime.current = Date.now();
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start recording', err);
      setIsRecording(false);
    }
  };

  const toggleMic = () => {
    if (role === 'Candidate' && micEnabled) {
      alert('Microphone must remain on during the interview.');
      return;
    }
    if (localParticipant) localParticipant.setMicrophoneEnabled(!micEnabled);
  };

  const toggleCam = () => {
    if (role === 'Candidate' && camEnabled) {
      alert('Video must remain on during the interview.');
      return;
    }
    if (localParticipant) localParticipant.setCameraEnabled(!camEnabled);
  };
  
  const toggleScreenShare = async () => {
    if (localParticipant) {
      if (!screenEnabled && setIsSystemDialogExpected) {
        setIsSystemDialogExpected(true);
      }
      try {
        await localParticipant.setScreenShareEnabled(!screenEnabled);
      } catch (err) {
        console.error('Screen share error or cancelled:', err);
      } finally {
        if (setIsSystemDialogExpected) {
          setTimeout(() => setIsSystemDialogExpected(false), 500);
        }
      }
    }
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    send(chatInput.trim());
    setChatInput('');
  };

  const leaveInterview = async () => {
    window.__isLeavingInterview = true;
    setIsSystemDialogExpected(true);
    if (role === 'Interviewer') {
      try {
        await fetch(`/api/interviews/room/${roomId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Completed' })
        });
      } catch(e) {}
      window.location.href = '/interviewer/dashboard';
    } else {
      window.location.href = '/';
    }
  };

  return (
    <div className="room-layout" style={{ height: '100%' }}>
      {role === 'Candidate' && globalSettings.antiCheat !== false && (
        <AntiCheat 
          isSystemDialogExpected={isSystemDialogExpected} 
          onViolation={handleViolation} 
          camEnabled={camEnabled} 
          screenEnabled={screenEnabled}
          totalViolations={candidateViolations}
          localVideoTrack={localTracks.find(t => t.source === Track.Source.Camera)}
          localAudioTrack={localTracks.find(t => t.source === Track.Source.Microphone)}
          onAIStatusChange={handleAIStatusChange}
        />
      )}

      {isRulesOpen && (
        <div className="warning-overlay" style={{ zIndex: 9999 }}>
          <div className="warning-modal" style={{ textAlign: 'left', maxWidth: '500px' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#111827', margin: 0, paddingBottom: '1rem', borderBottom: '1px solid #e5e7eb' }}>
              <ShieldCheck size={24} color="#4f46e5" /> AI Proctoring Rules
            </h2>
            <p style={{ color: '#4b5563', fontSize: '0.95rem', lineHeight: '1.5', marginTop: '1rem' }}>
              This interview is actively monitored by an AI Proctor. 
            </p>
            <ul style={{ color: '#374151', fontSize: '0.9rem', lineHeight: '1.5', marginTop: '1rem', paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', textAlign: 'left' }}>
              <li><strong>Look Away:</strong> Turning  head completely, or darting eyes away from the screen for 5 consecutive seconds (10 seconds if sharing screen) will trigger a "Looking Away" warning.</li>
              <li><strong>Leave the Frame:</strong> Ducking under desk or covering webcam for 5 consecutive seconds will trigger a "No Face Detected" warning.</li>
              <li><strong>Multiple Voices:</strong> If highly varied pitch frequencies (multiple speakers) or loud voices while lips are closed are detected for 2 seconds, it will trigger a "Multiple Voices" warning.</li>
              <li><strong>Window Focus:</strong> Switching tabs, minimizing, or resizing the interview window will be recorded as a violation.</li>
            </ul>
            <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn-primary" onClick={() => setIsRulesOpen(false)} style={{ padding: '0.5rem 1rem' }}>Understood</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Top Information Bar */}
      <div className="top-bar">
        <div className="meeting-info">
          <ShieldCheck size={18} className="meeting-shield" />
          <span>Interview Secure Room</span>
          {role === 'Interviewer' && (
            <span style={{ marginLeft: '1rem', background: '#eef2ff', color: '#4f46e5', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: remoteAIStatus.includes('✅') ? '#10b981' : (remoteAIStatus.includes('Init') ? '#f59e0b' : '#ef4444') }} />
              AI: {remoteAIStatus ? remoteAIStatus.replace(/ ✅| ⚠️| 👀| 🔈/g, '') : 'Connecting...'}
            </span>
          )}
          {role === 'Interviewer' && remoteViolations > 0 && (
            <span style={{ marginLeft: '0.5rem', background: '#fee2e2', color: '#ef4444', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <ShieldCheck size={14} /> Candidate Violations: {remoteViolations}
            </span>
          )}
        </div>
        <div className="view-controls">
          {role === 'Interviewer' && (
            <>
              <button 
                onClick={() => setIsRulesOpen(true)}
                style={{ background: 'transparent', border: 'none', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginRight: '1rem', fontWeight: '600' }}
              >
                <ShieldCheck size={18} />
                <span>AI Rules</span>
              </button>
              <button 
                onClick={toggleRecording}
                style={{ background: 'transparent', border: 'none', color: isRecording ? '#ef4444' : 'currentColor', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginRight: '1rem', fontWeight: '500' }}
              >
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: isRecording ? '#ef4444' : 'currentColor' }} />
                <span>{isRecording ? 'Recording...' : 'Record'}</span>
              </button>
              <button 
                onClick={() => setIsNotesOpen(!isNotesOpen)}
                style={{ background: 'transparent', border: 'none', color: isNotesOpen ? '#0b5cff' : 'currentColor', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginRight: '1rem', fontWeight: '500' }}
              >
                <ClipboardList size={18} />
                <span>Notes</span>
              </button>
            </>
          )}
          <Info size={16} />
          <span>View</span>
        </div>
      </div>

      {/* Main Content Area (Video + Chat) */}
      <div className="content-area" style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        
        {/* Main Video Area (Powered by LiveKit) */}
        <div className="video-area" style={{ flex: 1, position: 'relative', background: '#000', overflow: 'hidden' }}>
          
          {/* Remote Participant(s) */}
          {remoteTracks.length > 0 ? (
            <div className="main-video-container" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
              {remoteTracks.some(t => t.source === Track.Source.ScreenShare) ? (
                 <>
                   {/* Full Screen: Screen Share */}
                   <ParticipantTile 
                     trackRef={remoteTracks.find(t => t.source === Track.Source.ScreenShare)} 
                     style={{ width: '100%', height: '100%' }} 
                   />
                   {/* PIP: Camera */}
                   <div style={{ position: 'absolute', bottom: '20px', right: '20px', width: '280px', aspectRatio: '4/3', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 10px 25px rgba(0,0,0,0.5)', zIndex: 50, border: '2px solid rgba(255,255,255,0.1)' }}>
                     <ParticipantTile 
                       trackRef={remoteTracks.find(t => t.source === Track.Source.Camera)} 
                       style={{ width: '100%', height: '100%' }} 
                     />
                   </div>
                 </>
              ) : (
                <ParticipantTile 
                  trackRef={remoteTracks.find(t => t.source === Track.Source.Camera) || remoteTracks[0]} 
                  style={{ width: '100%', height: '100%' }} 
                />
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)' }}>
              {role === 'Interviewer' ? 'Waiting for candidate to join' : 'Waiting for interviewer to join'}
            </div>
          )}

          {/* Local Participant (Minimized PiP) */}
          {localTracks.length > 0 && (
            <div className="pip-container" style={{ 
              position: 'absolute', 
              bottom: '20px', 
              right: '20px', 
              width: isLocalMinimized ? '48px' : '280px', 
              aspectRatio: isLocalMinimized ? '1/1' : '16/9', 
              borderRadius: '12px', 
              overflow: 'hidden', 
              boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
              border: '2px solid rgba(255,255,255,0.15)',
              zIndex: 10,
              background: '#111',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
            }}>
              {!isLocalMinimized && (
                <ParticipantTile 
                  trackRef={localTracks[0]} 
                  style={{ width: '100%', height: '100%' }}
                />
              )}
              
              <button 
                onClick={() => setIsLocalMinimized(!isLocalMinimized)}
                style={{ 
                  position: 'absolute', 
                  top: isLocalMinimized ? '0' : '8px', 
                  right: isLocalMinimized ? '0' : '8px',
                  width: isLocalMinimized ? '100%' : '28px',
                  height: isLocalMinimized ? '100%' : '28px',
                  background: isLocalMinimized ? 'transparent' : 'rgba(0,0,0,0.6)',
                  backdropFilter: isLocalMinimized ? 'none' : 'blur(4px)',
                  color: 'white',
                  border: 'none',
                  borderRadius: isLocalMinimized ? '0' : '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  zIndex: 20,
                  transition: 'background 0.2s'
                }}
                title={isLocalMinimized ? "Restore self view" : "Minimize self view"}
              >
                {isLocalMinimized ? <Camera size={20} /> : <Minimize2 size={16} />}
              </button>
            </div>
          )}
        </div>

        {/* Chat Sidebar */}
        {isChatOpen && (
          <div className="chat-sidebar">
            <div className="chat-header">
              <h3>Meeting Chat</h3>
              <button onClick={() => setIsChatOpen(false)} className="close-btn"><X size={20} /></button>
            </div>
            
            <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {displayMessages.map(msg => (
                <div key={msg.id} className="chat-message" style={{ background: '#f3f4f6', padding: '0.75rem', borderRadius: '8px' }}>
                  <div className="chat-sender" style={{ fontWeight: '600', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                    {msg.from?.identity || 'User'} <span style={{ fontSize: '0.7rem', fontWeight: 'normal' }}>{new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                  </div>
                  <div className="chat-text" style={{ fontSize: '0.95rem', color: '#111827', wordBreak: 'break-word' }}>{msg.message}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            
            <form onSubmit={sendMessage} className="chat-input-area" style={{ padding: '1rem', borderTop: '1px solid var(--border-light)' }}>
              <input 
                ref={chatInputRef}
                type="text" 
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                placeholder="Type message here..." 
                className="chat-input"
                style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e5e7eb', pointerEvents: 'auto', userSelect: 'text', background: 'white', color: '#111827' }}
              />
            </form>
          </div>
        )}

        {/* Interviewer Notes Sidebar */}
        {role === 'Interviewer' && isNotesOpen && (
          <div className="notes-sidebar" style={{ pointerEvents: 'auto', userSelect: 'text', zIndex: 50 }}>
            <div className="notes-header">
              <h3><ClipboardList size={18} /> Interviewer Notes</h3>
              <button onClick={() => setIsNotesOpen(false)} className="close-btn"><X size={20} /></button>
            </div>
            
            <div className="notes-body" style={{ pointerEvents: 'auto', userSelect: 'text' }}>
              <textarea 
                ref={notesTextareaRef}
                className="notes-textarea" 
                placeholder=""
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                }}
                style={{ pointerEvents: 'auto', userSelect: 'text', zIndex: 60, position: 'relative' }}
              />
            </div>
          </div>
        )}
        
      </div>

      {/* Bottom Control Bar */}
      <div className="control-bar">
        {/* Left Side: A/V Controls */}
        <div className="control-group">
          <button className={`control-btn ${micEnabled ? 'active' : 'danger'}`} onClick={toggleMic}>
            {micEnabled ? <Mic size={24} /> : <MicOff size={24} />}
            <span>{micEnabled ? 'Mute' : 'Unmute'}</span>
          </button>
          
          <button className={`control-btn ${camEnabled ? 'active' : 'danger'}`} onClick={toggleCam}>
            {camEnabled ? <Camera size={24} /> : <VideoOff size={24} />}
            <span>{camEnabled ? 'Stop Video' : 'Start Video'}</span>
          </button>
        </div>

        {/* Center: Interview Controls */}
        <div className="control-group">
          <button className={`control-btn ${screenEnabled ? 'active screen-active' : 'active'}`} onClick={toggleScreenShare}>
            <MonitorUp size={24} color={screenEnabled ? "#ff4a4a" : "#23a059"} />
            <span style={{ color: screenEnabled ? '#ff4a4a' : '#23a059' }}>
              {screenEnabled ? 'Stop Share' : 'Share Screen'}
            </span>
          </button>
          
          <button className={`control-btn ${isChatOpen ? 'chat-active' : 'active'}`} onClick={() => setIsChatOpen(!isChatOpen)}>
            <MessageSquare size={24} color={isChatOpen ? "#0b5cff" : "currentColor"} />
            <span style={{ color: isChatOpen ? '#0b5cff' : 'currentColor' }}>Chat</span>
          </button>
        </div>

        {/* Right Side: Leave */}
        <div className="control-group">
          <button className="btn-end" onClick={leaveInterview} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <LogOut size={18} /> End
          </button>
        </div>
      </div>

    </div>
  );
}
