"use client";

import { useEffect, useState, useRef, useCallback } from 'react';
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

// Simple Auto-Correlation Pitch Tracker for Heuristic Diarization
function detectPitch(buffer, sampleRate) {
  let SIZE = buffer.length;
  let rms = 0;
  for (let i = 0; i < SIZE; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.002) return -1; // Lowered RMS to allow analyzing quiet phone speakers

  let c = new Array(SIZE).fill(0);
  for (let i = 0; i < SIZE; i++)
    for (let j = 0; j < SIZE - i; j++)
      c[i] += buffer[j] * buffer[j + i];

  let d = 0; while (c[d] > c[d + 1] && d < SIZE - 1) d++;
  let maxval = -1, maxpos = -1;
  for (let i = d; i < SIZE; i++) {
    if (c[i] > maxval) { maxval = c[i]; maxpos = i; }
  }
  let T0 = maxpos;
  return T0 === 0 ? -1 : sampleRate / T0;
}

export default function AntiCheat({ isSystemDialogExpected, onViolation, camEnabled, screenEnabled, totalViolations, localVideoTrack, localAudioTrack, onAIStatusChange }) {
  const [isWarningVisible, setIsWarningVisible] = useState(false);
  const [violationCount, setViolationCount] = useState(totalViolations || 0);
  const [lastViolationType, setLastViolationType] = useState(null);
  
  const videoRef = useRef(null);
  const [faceLandmarker, setFaceLandmarker] = useState(null);
  const isWarningVisibleRef = useRef(false);
  
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const pitchHistoryRef = useRef([]);

  useEffect(() => {
    isWarningVisibleRef.current = isWarningVisible;
  }, [isWarningVisible]);

  useEffect(() => {
    if (totalViolations !== undefined) setViolationCount(totalViolations);
  }, [totalViolations]);

  // Audio Analyser Setup for Lip-Sync Detection
  useEffect(() => {
    const streamTrack = localAudioTrack?.track?.mediaStreamTrack || localAudioTrack?.publication?.track?.mediaStreamTrack;
    if (!streamTrack) return;
    
    let audioCtx;
    let pitchInterval;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const stream = new MediaStream([streamTrack]);
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048; // Needed for pitch detection
      source.connect(analyser);
      
      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;
      
      // Fast sampling loop for pitch detection (runs 10x a second)
      pitchInterval = setInterval(() => {
         const timeData = new Float32Array(analyser.fftSize);
         analyser.getFloatTimeDomainData(timeData);
         const p = detectPitch(timeData, audioCtx.sampleRate);
         if (p > 60 && p < 500) {
             pitchHistoryRef.current.push(p);
             if (pitchHistoryRef.current.length > 50) pitchHistoryRef.current.shift(); // Keep last 5 seconds of voiced speech
         }
      }, 100);
      
    } catch (e) {
      console.error("Error setting up audio analyser", e);
    }
    
    return () => {
      if (pitchInterval) clearInterval(pitchInterval);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(console.error);
      }
    };
  }, [localAudioTrack]);

  const expectDialogRef = useRef(isSystemDialogExpected);
  useEffect(() => {
    expectDialogRef.current = isSystemDialogExpected;
  }, [isSystemDialogExpected]);
  
  const screenEnabledRef = useRef(screenEnabled);
  const gracePeriodEndRef = useRef(0);
  useEffect(() => {
    if (screenEnabledRef.current === true && screenEnabled === false) {
      gracePeriodEndRef.current = performance.now() + 5000; // 5 second grace period
    }
    screenEnabledRef.current = screenEnabled;
  }, [screenEnabled]);

  const lastTriggerTimeRef = useRef(0);

  const triggerWarning = useCallback((type) => {
    const now = Date.now();
    if (now - lastTriggerTimeRef.current < 1500) return; 
    lastTriggerTimeRef.current = now;

    setLastViolationType(type);
    setViolationCount((prev) => prev + 1);
    if (onViolation) onViolation();
    
    setIsWarningVisible(true);
    console.warn(`Anti-cheat violation recorded: ${type}`);
  }, [onViolation]);

  useEffect(() => {
    const isProtected = () => expectDialogRef.current || window.__isLeavingInterview || screenEnabledRef.current || performance.now() < gracePeriodEndRef.current;
    
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && !isProtected()) {
        triggerWarning('Tab Switch');
      }
    };
    const handleBlur = () => {
      if (!isProtected()) {
        triggerWarning('Lost Focus');
      }
    };
    const handleResize = () => {
      if (!isProtected() && performance.now() > 3000) {
        triggerWarning('Window Resized');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('resize', handleResize);
    };
  }, [triggerWarning]);

  const prevCamEnabledRef = useRef(camEnabled);
  useEffect(() => {
    if (prevCamEnabledRef.current === true && camEnabled === false) {
      triggerWarning('Camera Disabled');
    }
    prevCamEnabledRef.current = camEnabled;
  }, [camEnabled, triggerWarning]);

  // Load ML Models
  useEffect(() => {
    const loadModels = async () => {
      try {
        if (onAIStatusChange) onAIStatusChange('Loading ML Model');
        const filesetResolver = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        const landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
          },
          outputFaceBlendshapes: true,
          runningMode: "VIDEO",
          numFaces: 2,
          minFaceDetectionConfidence: 0.75,
          minFacePresenceConfidence: 0.75,
          minTrackingConfidence: 0.75
        });
        setFaceLandmarker(landmarker);
      } catch (err) {
        console.error('Failed to load MediaPipe models', err);
        if (onAIStatusChange) onAIStatusChange('ML Load Error ⚠️');
      }
    };
    loadModels();
  }, []);

  // Attach Video Stream
  useEffect(() => {
    if (faceLandmarker && localVideoTrack && videoRef.current) {
      const nativeTrack = localVideoTrack?.track?.mediaStreamTrack 
        || localVideoTrack?.publication?.track?.mediaStreamTrack
        || localVideoTrack?.mediaStreamTrack;
        
      if (nativeTrack instanceof MediaStreamTrack) {
        const stream = new MediaStream([nativeTrack]);
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [faceLandmarker, localVideoTrack]);

  // ML Analysis Loop
  useEffect(() => {
    let interval;
    let consecutiveLookAways = 0;
    let consecutiveNoFace = 0;
    let consecutiveVoices = 0;
    let consecutiveMultipleFaces = 0;
    
    const analyzeFace = () => {
      if (!faceLandmarker || !videoRef.current) {
        if (onAIStatusChange) onAIStatusChange('Loading Models...');
        return;
      }
      
      if (!camEnabled) {
        if (onAIStatusChange) onAIStatusChange('Camera Disabled ⚠️');
        return;
      }

      if (isWarningVisibleRef.current) {
        if (onAIStatusChange) onAIStatusChange('Violation Locked ⚠️');
        return;
      }
      
      if (!videoRef.current.srcObject) {
         if (onAIStatusChange) onAIStatusChange('Waiting for Stream...');
         return;
      }

      if (videoRef.current.readyState < 2) {
         // Self-healing: if LiveKit swapped the track silently, re-attach it
         const nativeTrack = localVideoTrack?.track?.mediaStreamTrack || localVideoTrack?.publication?.track?.mediaStreamTrack || localVideoTrack?.mediaStreamTrack;
         if (nativeTrack) {
            const currentTrack = videoRef.current.srcObject.getVideoTracks()[0];
            if (currentTrack !== nativeTrack) {
               videoRef.current.srcObject = new MediaStream([nativeTrack]);
               videoRef.current.play().catch(()=>{});
            }
         }
         if (onAIStatusChange) onAIStatusChange('starting camera');
         return;
      }
      
      try {
        const startTimeMs = performance.now();
        const results = faceLandmarker.detectForVideo(videoRef.current, startTimeMs);
        
        // Map faces and calculate their relative size
        const faces = (results.faceLandmarks || []).map((landmarks, index) => {
          const width = landmarks[454].x - landmarks[234].x;
          const height = landmarks[152].y - landmarks[10].y;
          return {
            landmarks,
            blendshapes: results.faceBlendshapes?.[index]?.categories || [],
            width,
            height
          };
        });

        // Filter out tiny false-positive faces from background patterns (must be > 10% of frame)
        const validFaces = faces.filter(f => f.width > 0.10 && f.height > 0.10);

        if (validFaces.length === 0) {
          consecutiveNoFace++;
          consecutiveLookAways = 0;
          consecutiveVoices = 0;
          consecutiveMultipleFaces = 0;
          if (consecutiveNoFace >= 5) {
            if (onAIStatusChange) onAIStatusChange('No Face Detected ⚠️');
            triggerWarning('No Face Detected');
            consecutiveNoFace = 0;
          } else {
            if (onAIStatusChange) onAIStatusChange('Face Lost 👀');
          }
        } else {
          consecutiveNoFace = 0;
          // If multiple faces are detected, simply track the largest one (the candidate)
          const primaryFace = validFaces.sort((a, b) => b.width - a.width)[0];
          
          // Head pose estimation (Nose vs Jaw Edges)
          const landmarks = primaryFace.landmarks;
          const nose = landmarks[1];
          const leftEdge = landmarks[234];
          const rightEdge = landmarks[454];

          const faceWidth = rightEdge.x - leftEdge.x;
          const leftDist = nose.x - leftEdge.x;
          const rightDist = rightEdge.x - nose.x;
          
          const headTurnRatio = Math.max(leftDist, rightDist) / faceWidth;
          const headTurned = headTurnRatio > 0.80; // Moderate head turn
          
          // Eye tracking via Blendshapes (ARKit)
          let eyesTurned = false;
          if (primaryFace.blendshapes) {
             const getScore = (name) => primaryFace.blendshapes.find(b => b.categoryName === name)?.score || 0;
             // Moderate eye tracking (0.55)
             const leftLook = getScore('eyeLookOutLeft') > 0.55 || getScore('eyeLookInRight') > 0.55;
             const rightLook = getScore('eyeLookOutRight') > 0.55 || getScore('eyeLookInLeft') > 0.55;
             
             if (leftLook || rightLook) {
                eyesTurned = true;
             }
          }
          
          if (validFaces.length > 1) {
              consecutiveMultipleFaces++;
              if (consecutiveMultipleFaces >= 3) {
                  if (onAIStatusChange) onAIStatusChange('Multiple Faces Detected ⚠️');
                  triggerWarning('Multiple Faces Detected');
                  consecutiveMultipleFaces = 0;
              } else {
                  if (onAIStatusChange) onAIStatusChange('detecting ⚠️');
              }
          } else {
              if (consecutiveMultipleFaces > 0) consecutiveMultipleFaces--;
              
              if (headTurned || eyesTurned) {
                  consecutiveLookAways++;
                  const lookAwayLimit = screenEnabledRef.current ? 10 : 5;
                  if (consecutiveLookAways >= lookAwayLimit) {
                      if (onAIStatusChange) onAIStatusChange('Looking Away ⚠️');
                      triggerWarning('Looking Away');
                      consecutiveLookAways = 0;
                  } else {
                      if (onAIStatusChange) onAIStatusChange('Glancing Away 👀');
                  }
              } else {
                  if (consecutiveLookAways > 0) consecutiveLookAways--;
              }
          }

          // External Voice / Multiple Voices Detection
          let isSpeakingInMic = false;
          let hasHumanPitch = false;
          
          if (analyserRef.current && audioContextRef.current) {
            const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
            analyserRef.current.getByteFrequencyData(dataArray);
            
            // So we use the max volume peak instead.
            const maxVolume = Math.max(...dataArray);
            if (maxVolume > 15) { // Highly sensitive threshold to catch quiet external voices
              isSpeakingInMic = true;
              
              // Verify that the sound is actually a human voice (has a fundamental pitch)
              // and not just a dog barking, a clap, or unpitched room noise
              const timeData = new Float32Array(analyserRef.current.fftSize);
              analyserRef.current.getFloatTimeDomainData(timeData);
              const p = detectPitch(timeData, audioContextRef.current.sampleRate);
              if (p > 60 && p < 500) {
                  hasHumanPitch = true;
              }
            }
          }
          
          // Use outer lips (0, 17) instead of inner lips (13, 14) to better track through facial hair/beards
          const upperLip = landmarks[0];
          const lowerLip = landmarks[17];
          const mouthOpenRatio = Math.abs(upperLip.y - lowerLip.y) / primaryFace.height;
          // Ultra-forgiving mouth threshold for thick beards or quiet mumbling
          const lipsMoving = mouthOpenRatio > 0.010; 
          
          // Trigger if a human voice is heard but the candidate's lips are closed
          if (hasHumanPitch && !lipsMoving) {
              consecutiveVoices++;
              if (consecutiveVoices >= 2) { // 2 seconds of anomaly required for termination
                  if (onAIStatusChange) onAIStatusChange('Multiple Voices ⚠️');
                  triggerWarning('Multiple Voices Detected');
                  consecutiveVoices = 0;
              } else if (consecutiveVoices >= 1) { // 1 second before showing yellow warning
                  if (onAIStatusChange) onAIStatusChange('Audio Anomaly 🔈');
              }
          } else if (isSpeakingInMic && lipsMoving) {
              // Valid talking! Instantly clear the strike bucket.
              consecutiveVoices = 0;
          } else {
              // Silence. Slowly leak.
              if (consecutiveVoices > 0) consecutiveVoices--;
              
              if (consecutiveLookAways === 0 && consecutiveMultipleFaces === 0 && consecutiveVoices === 0) {
                  if (onAIStatusChange) onAIStatusChange('Monitoring Active ✅');
              }
          }
        }
      } catch (e) {
        if (onAIStatusChange) onAIStatusChange('Camera Error ⚠️');
      }
    };
    
    interval = setInterval(analyzeFace, 1000); 
    return () => clearInterval(interval);
  }, [faceLandmarker, triggerWarning, camEnabled, onAIStatusChange]);

  return (
    <>
      <video ref={videoRef} autoPlay playsInline muted style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
      {isWarningVisible && (
        <div className="warning-overlay">
          <div className="warning-modal">
            <div className="warning-icon-container">
              <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="warning-icon">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
                <path d="M12 9v4"></path>
                <path d="M12 17h.01"></path>
              </svg>
            </div>
            
            <h2>Termination Alert</h2>
            
            <p>
              {lastViolationType === 'Camera Disabled' && "Your camera has been turned off."}
              {lastViolationType === 'No Face Detected' && "We could not detect a face in the camera frame."}
              {lastViolationType === 'Multiple Faces Detected' && "Multiple people were detected in the camera frame."}
              {lastViolationType === 'Multiple Voices Detected' && "Multiple distinct voices were detected in the background."}
              {lastViolationType === 'Looking Away' && "You were detected repeatedly looking away from the screen for an extended period of time."}
              {(lastViolationType === 'Tab Switch' || lastViolationType === 'Lost Focus' || lastViolationType === 'Window Resized') && "You have switched tabs, minimized, resized, or lost focus on the interview window."}
              <br/><br/>
              This action is not allowed and has been recorded. Further violations may result in immediate termination.
            </p>
            
            <button 
              className="btn-primary warning-btn"
              onClick={() => setIsWarningVisible(false)}
            >
              Acknowledge and Return
            </button>
          </div>
        </div>
      )}
    </>
  );
}
