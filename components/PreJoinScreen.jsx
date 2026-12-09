"use client";

import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Video as Camera, VideoOff, Settings } from 'lucide-react';

export default function PreJoinScreen({ roomId, role = 'Candidate', onJoin }) {
  const [stream, setStream] = useState(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const videoRef = useRef(null);

  useEffect(() => {
    if (role === 'Candidate') {
      try {
        const bc = new BroadcastChannel('interview-events');
        bc.postMessage({ type: 'CANDIDATE_JOINED', roomId });
        bc.close();
      } catch(e) {}
    }

    const startMedia = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ 
          video: true, 
          audio: true 
        });
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (error) {
        console.error("Error accessing media devices.", error);
      }
    };

    startMedia();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []); // Run only once

  // Bind stream to video element
  useEffect(() => {
    if (stream && videoRef.current && videoRef.current.srcObject !== stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const toggleMic = () => {
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setMicEnabled(audioTrack.enabled);
      }
    }
  };

  const toggleCam = () => {
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setCamEnabled(videoTrack.enabled);
      }
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (role === 'Candidate' && (!micEnabled || !camEnabled)) {
      alert('You must enable both your camera and microphone to join the interview.');
      return;
    }
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    onJoin(displayName || role, micEnabled, camEnabled);
  };

  return (
    <div className="prejoin-container">
      <div className="prejoin-content">
        <h1>Ready to join?</h1>
        <p>Interview Room: <strong>{roomId}</strong></p>
        
        <div className="prejoin-preview">
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className="preview-video" 
            style={{ display: camEnabled ? 'block' : 'none' }}
          />
          {!camEnabled && (
            <div className="preview-placeholder">
              <Camera size={48} color="#9ca3af" />
              <span>Camera is off</span>
            </div>
          )}
          
          <div className="preview-controls">
            <button 
              type="button"
              className={`control-btn ${!micEnabled ? 'disabled' : ''}`}
              onClick={() => {
                if (role === 'Candidate') {
                  alert('Microphone must remain on during the interview.');
                  return;
                }
                toggleMic();
              }}
            >
              {micEnabled ? <Mic size={20} /> : <MicOff size={20} color="#ef4444" />}
            </button>
            <button 
              type="button"
              className={`control-btn ${!camEnabled ? 'disabled' : ''}`}
              onClick={() => {
                if (role === 'Candidate') {
                  alert('Video must remain on during the interview.');
                  return;
                }
                toggleCam();
              }}
            >
              {camEnabled ? <Camera size={20} /> : <VideoOff size={20} color="#ef4444" />}
            </button>
          </div>
        </div>

        <form onSubmit={handleJoin} className="prejoin-form">
          <button type="submit" className="btn-primary join-btn">
            Join Interview
          </button>
        </form>
      </div>
    </div>
  );
}
