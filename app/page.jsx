"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Video } from 'lucide-react';

export default function Home() {
  const [roomId, setRoomId] = useState('');
  const router = useRouter();

  const handleJoin = (e) => {
    e.preventDefault();
    if (roomId.trim()) {
      router.push(`/interview/${roomId}`);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div className="join-container">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
          <div style={{ background: 'var(--accent-primary)', padding: '1rem', borderRadius: '16px' }}>
            <Video size={48} color="white" />
          </div>
        </div>
        
        <h1 style={{ marginBottom: '0.5rem', fontSize: '1.5rem', textAlign: 'center', fontWeight: '600' }}>
          Join Interview
        </h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', textAlign: 'center', fontSize: '0.9rem' }}>
          Please enter your Interview ID.
        </p>
        
        <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input
            type="text"
            placeholder="Interview ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '6px',
              border: '1px solid var(--border-light)',
              background: 'white',
              color: 'var(--text-primary)',
              fontSize: '1rem',
              outline: 'none',
              width: '100%'
            }}
            required
          />
          <button type="submit" className="btn-primary" style={{ marginTop: '0.5rem' }}>
            Join
          </button>
        </form>
      </div>
    </div>
  );
}
