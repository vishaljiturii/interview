"use client";

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import VideoRoom from '@/components/VideoRoom';
import PreJoinScreen from '@/components/PreJoinScreen';

export default function InterviewRoom({ params }) {
  const roomId = params.roomId;
  const searchParams = useSearchParams();
  const role = searchParams.get('role') === 'interviewer' ? 'Interviewer' : 'Candidate';
  const [hasJoined, setHasJoined] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [initialMic, setInitialMic] = useState(true);
  const [initialCam, setInitialCam] = useState(true);

  const handleJoin = (name, mic, cam) => {
    setDisplayName(name);
    setInitialMic(mic);
    setInitialCam(cam);
    setHasJoined(true);
  };

  if (!hasJoined) {
    return <PreJoinScreen roomId={roomId} role={role} onJoin={handleJoin} />;
  }

  return (
    <VideoRoom 
      roomId={roomId} 
      role={role} 
      displayName={displayName}
      initialMic={initialMic}
      initialCam={initialCam}
    />
  );
}
