"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  LayoutDashboard, Calendar, Users, Settings, LogOut, Bell, Search,
  Video, CheckCircle2, Clock, Plus, Trash2, User, Briefcase, X, ClipboardList, Edit
} from 'lucide-react';

export default function InterviewerDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  
  // State for interviews
  const [interviews, setInterviews] = useState([]);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);
  const [newCandidateName, setNewCandidateName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [editingInterviewId, setEditingInterviewId] = useState(null);
  
  // Settings State
  const [settings, setSettings] = useState({
    name: '',
    email: '',
    antiCheat: true,
    record: false,
    notifications: true
  });
  const [savedName, setSavedName] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  // Notes Modal State
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [currentNotes, setCurrentNotes] = useState('');
  const [currentCandidate, setCurrentCandidate] = useState('');

  const [notificationsHistory, setNotificationsHistory] = useState([]);
  const prevInterviewsRef = useRef([]);
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const showNotification = (message) => {
    setNotificationsHistory(prev => [{ id: Date.now() + Math.random(), text: message, read: false }, ...prev].slice(0, 10));
    setIsNotificationMenuOpen(true);
    // Auto-hide the dropdown after 8 seconds, but only if they didn't hover/interact
    setTimeout(() => setIsNotificationMenuOpen(false), 8000);
  };

  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    setSettingsError('');
    setSettingsSaved(false);

    try {
      const profileRes = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: settings.name, email: settings.email })
      });
      const profileData = await profileRes.json();
      if (!profileRes.ok) {
        throw new Error(profileData.error || 'Failed to update profile');
      }

      const prefs = {
        antiCheat: settings.antiCheat,
        record: settings.record,
        notifications: settings.notifications
      };
      const settingsRes = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prefs)
      });
      if (!settingsRes.ok) {
        const errData = await settingsRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save preferences');
      }

      localStorage.setItem('interviewSettings', JSON.stringify(prefs));
      setSettings(prev => ({
        ...prev,
        name: profileData.user.name,
        email: profileData.user.email
      }));
      setSavedName(profileData.user.name);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
    } catch (e) {
      console.error('Failed to save settings to backend:', e);
      setSettingsError(e.message || 'Failed to save settings');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const fetchInterviews = async () => {
    try {
      const res = await fetch('/api/interviews');
      const data = await res.json();
      if (res.ok) {
        if (settingsRef.current.notifications !== false) {
          const isInitialLoad = prevInterviewsRef.current.length === 0;
          data.interviews.forEach(newInv => {
            const oldInv = prevInterviewsRef.current.find(i => i.id === newInv.id);
            if (newInv.status === 'Waiting') {
              if (isInitialLoad || (oldInv && oldInv.status !== 'Waiting')) {
                showNotification(`${newInv.candidate} is in the waiting room for ${newInv.role}!`);
              }
            }
          });
        }
        prevInterviewsRef.current = data.interviews;
        setInterviews(data.interviews);
      }
    } catch (error) {
      console.error('Failed to fetch interviews:', error);
    }
  };

  useEffect(() => {
    fetchInterviews();
    const intervalId = setInterval(fetchInterviews, 5000);
    
    // Load logged-in user profile from session
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async res => {
        if (res.status === 401) {
          router.push('/interviewer/login');
          return null;
        }
        return res.json();
      })
      .then(data => {
        if (data?.user) {
          setSettings(prev => ({
            ...prev,
            name: data.user.name,
            email: data.user.email
          }));
          setSavedName(data.user.name);
        }
      })
      .catch(err => console.error('Failed to load user profile:', err));

    // Load interview preferences only (never overwrite personal profile info)
    fetch('/api/settings', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (data && typeof data === 'object') {
          const prefs = {
            antiCheat: typeof data.antiCheat === 'boolean' ? data.antiCheat : true,
            record: typeof data.record === 'boolean' ? data.record : false,
            notifications: typeof data.notifications === 'boolean' ? data.notifications : true
          };
          setSettings(prev => ({ ...prev, ...prefs }));
          localStorage.setItem('interviewSettings', JSON.stringify(prefs));
        }
      })
      .catch(() => {
        const saved = localStorage.getItem('interviewSettings');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            setSettings(prev => ({
              ...prev,
              antiCheat: typeof parsed.antiCheat === 'boolean' ? parsed.antiCheat : prev.antiCheat,
              record: typeof parsed.record === 'boolean' ? parsed.record : prev.record,
              notifications: typeof parsed.notifications === 'boolean' ? parsed.notifications : prev.notifications
            }));
          } catch (e) {
            console.error('Failed to parse settings');
          }
        }
      });
      
    return () => clearInterval(intervalId);
  }, []);

  const handleCreateInterview = async (e) => {
    e.preventDefault();
    try {
      let formattedTime = '';
      if (newDate && newTime) {
        const dateObj = new Date(`${newDate}T${newTime}`);
        formattedTime = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + 
                        dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      } else {
        formattedTime = `${newDate} ${newTime}`.trim();
      }

      let res;
      if (editingInterviewId) {
        res = await fetch(`/api/interviews/${editingInterviewId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ candidate: newCandidateName, role: newRole, time: formattedTime })
        });
      } else {
        res = await fetch('/api/interviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ candidate: newCandidateName, role: newRole, time: formattedTime })
        });
      }
      
      if (res.ok) {
        fetchInterviews();
        setIsModalOpen(false);
        setNewCandidateName('');
        setNewRole('');
        setNewDate('');
        setNewTime('');
        setEditingInterviewId(null);
      }
    } catch (error) {
      console.error('Failed to create interview:', error);
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await fetch(`/api/interviews/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setInterviews(interviews.filter(inv => inv.id !== id));
      }
    } catch (error) {
      alert('Failed to complete interview.');
    }
  };

  const handleEditClick = (interview) => {
    setNewCandidateName(interview.candidate);
    setNewRole(interview.role);
    setEditingInterviewId(interview.id);
    
    try {
      const currentYear = new Date().getFullYear();
      const parsed = new Date(`${interview.time}, ${currentYear}`);
      if (!isNaN(parsed)) {
        setNewDate(parsed.toISOString().split('T')[0]);
        setNewTime(parsed.toTimeString().substring(0, 5));
      }
    } catch (e) {
      setNewDate('');
      setNewTime('');
    }
    
    setIsModalOpen(true);
  };

  const handleMarkComplete = async (id) => {
    try {
      const res = await fetch(`/api/interviews/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Completed' })
      });
      
      if (res.ok) {
        setInterviews(interviews.map(inv => 
          inv.id === id ? { ...inv, status: 'Completed' } : inv
        ));
      }
    } catch (error) {
      console.error('Failed to update interview:', error);
    }
  };

  const handleJoin = async (interview) => {
    if (interview.status === 'Scheduled' || interview.status === 'Waiting') {
      try {
        await fetch(`/api/interviews/${interview.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'In Progress' })
        });
      } catch(e) {}
    }
    window.open(`/interview/${interview.roomId}?role=interviewer`, '_blank');
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/me', { method: 'DELETE' });
    } catch (e) {
      console.error('Logout error:', e);
    }
    localStorage.removeItem('interviewSettings');
    router.push('/interviewer/login');
  };

  // Filter based on search query
  const filteredInterviews = interviews.filter(i => 
    i.candidate.toLowerCase().includes(searchQuery.toLowerCase()) ||
    i.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const upcomingInterviews = filteredInterviews.filter(i => i.status !== 'Completed');
  const completedInterviews = filteredInterviews.filter(i => i.status === 'Completed');

  // Calculate Metrics
  const totalInterviews = interviews.length;
  const countCompleted = interviews.filter(i => i.status === 'Completed').length;
  const pendingInterviews = totalInterviews - countCompleted;

  return (
    <div className="dashboard-layout">
      
      {/* Sidebar */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-header">
          <h2>Interview</h2>
        </div>
        
        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={20} />
            <span>Dashboard</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'schedule' ? 'active' : ''}`}
            onClick={() => setActiveTab('schedule')}
          >
            <Calendar size={20} />
            <span>Schedule</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'candidates' ? 'active' : ''}`}
            onClick={() => setActiveTab('candidates')}
          >
            <Users size={20} />
            <span>Candidates</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={20} />
            <span>Settings</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="dashboard-main">
        {/* Top Navbar */}
        <header className="dashboard-header">
          <div className="search-bar">
            <Search size={18} color="var(--text-secondary)" />
            <input 
              type="text" 
              placeholder="Search candidates or roles..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="header-actions">
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <button className="icon-btn" onClick={() => {
                setIsNotificationMenuOpen(!isNotificationMenuOpen);
                if (!isNotificationMenuOpen) {
                  setNotificationsHistory(prev => prev.map(n => ({ ...n, read: true })));
                }
              }} style={{ display: 'flex', alignItems: 'center' }}>
                <Bell size={20} />
                {notificationsHistory.some(n => !n.read) && <span className="notification-dot" style={{ position: 'absolute', top: '5px', right: '5px', width: '8px', height: '8px', background: '#ef4444', borderRadius: '50%' }}></span>}
              </button>

              {isNotificationMenuOpen && (
                <div className="profile-dropdown" style={{ right: '-50px', width: '320px', padding: 0 }}>
                  <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-light)', fontWeight: '600', fontSize: '0.9rem' }}>
                    Notifications
                  </div>
                  {notificationsHistory.length > 0 ? (
                    <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      {notificationsHistory.map(notif => (
                        <div key={notif.id} style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-light)', fontSize: '0.85rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'flex-start', gap: '0.75rem', background: notif.read ? 'transparent' : '#f0fdf4' }}>
                           <div style={{ marginTop: '2px', color: '#10b981' }}><Bell size={14} /></div>
                           <div>{notif.text}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ padding: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                      No new notifications
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <div style={{ position: 'relative' }}>
              <div 
                className="user-profile" 
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                style={{ cursor: 'pointer' }}
              >
                <div className="avatar">
                  <User size={20} color="white" />
                </div>
                <span>{savedName || 'Interviewer'}</span>
              </div>
              
              {isProfileMenuOpen && (
                <div className="profile-dropdown" style={{ right: 0, top: 'calc(100% + 10px)' }}>
                  <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', width: '100%', padding: '0.75rem 1rem', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)', fontWeight: '500' }}>
                    <LogOut size={16} color="var(--danger)" />
                    <span style={{ color: 'var(--danger)' }}>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="dashboard-content">
          {activeTab === 'dashboard' && (
            <>
              <div className="welcome-banner">
                <h1>{savedName ? `Welcome back, ${savedName.split(' ')[0]}!` : 'Welcome back!'}</h1>
                <p>You have {pendingInterviews} interviews scheduled for today.</p>
              </div>

          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-icon bg-blue"><Video size={24} color="#0b5cff" /></div>
              <div className="metric-data">
                <h3>Total Interviews</h3>
                <p>{totalInterviews}</p>
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-icon bg-orange"><Clock size={24} color="#f59e0b" /></div>
              <div className="metric-data">
                <h3>Pending Today</h3>
                <p>{pendingInterviews}</p>
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-icon bg-green"><CheckCircle2 size={24} color="#10b981" /></div>
              <div className="metric-data">
                <h3>Completed</h3>
                <p>{countCompleted}</p>
              </div>
            </div>
          </div>

          <div className="interviews-section">
            <div className="header-with-action" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', minHeight: '42px' }}>
              <h2 style={{ margin: 0 }}>Upcoming Interviews</h2>
              <button className="btn-primary" onClick={() => {
                setEditingInterviewId(null);
                setNewCandidateName('');
                setNewRole('');
                setNewDate('');
                setNewTime('');
                setIsModalOpen(true);
              }} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem', width: 'auto', flex: '0 0 auto' }}>
                <Plus size={16} />
                <span>Schedule New</span>
              </button>
            </div>
            
            {/* Upcoming Interviews Table */}
            <div className="table-container" style={{ marginBottom: '3rem' }}>
              <table className="data-table">
                <thead>
                    <tr>
                      <th>CANDIDATE</th>
                      <th>ROLE</th>
                      <th>DATE & TIME</th>
                      <th>STATUS</th>
                      <th>VIOLATIONS</th>
                      <th>ACTION</th>
                    </tr>
                </thead>
                <tbody>
                  {upcomingInterviews.length > 0 ? upcomingInterviews.map((interview) => (
                    <tr key={interview.id}>
                      <td>
                        <div className="candidate-info">
                          <span>{interview.candidate}</span>
                        </div>
                      </td>
                      <td>{interview.role}</td>
                      <td>{interview.time}</td>
                        <td>
                          <span className={`status-badge ${interview.status.toLowerCase()}`}>
                            {interview.status}
                          </span>
                        </td>
                        <td>
                          {interview.violations > 0 ? (
                            <span style={{ background: '#fee2e2', color: '#ef4444', padding: '0.25rem 0.5rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                              {interview.violations} Warning{interview.violations > 1 ? 's' : ''}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>None</span>
                          )}
                        </td>
                        <td>
                          <div className="action-buttons">
                          <button 
                            className="btn-primary table-btn"
                            onClick={() => handleJoin(interview)}
                          >
                            Join Room
                          </button>
                          
                          <button 
                            className="action-btn"
                            title="Copy Candidate Link"
                            style={{ background: '#f3f4f6', color: '#374151', padding: '0.4rem 0.75rem', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '500', cursor: 'pointer', border: '1px solid #e5e7eb' }}
                            onClick={() => {
                              navigator.clipboard.writeText(`${window.location.origin}/interview/${interview.roomId}?role=candidate`);
                              alert('Candidate link copied to clipboard!');
                            }}
                          >
                            Copy Link
                          </button>

                          <button 
                            className="action-btn"
                            title="View Notes"
                            style={{ background: '#f0fdf4', color: '#16a34a', padding: '0.4rem 0.75rem', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '500', cursor: 'pointer', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                            onClick={() => {
                              setCurrentCandidate(interview.candidate);
                              setCurrentNotes(interview.notes || 'No notes available for this candidate.');
                              setIsNotesModalOpen(true);
                            }}
                          >
                            <ClipboardList size={16} /> Notes
                          </button>

                          <button 
                            className="action-btn"
                            title="Edit Interview"
                            style={{ background: '#fef3c7', color: '#d97706', padding: '0.4rem 0.75rem', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '500', cursor: 'pointer', border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                            onClick={() => handleEditClick(interview)}
                          >
                            <Edit size={16} /> Edit
                          </button>

                          <button 
                            className="action-btn complete"
                            title="Mark as Completed"
                            onClick={() => handleMarkComplete(interview.id)}
                          >
                            <CheckCircle2 size={18} />
                          </button>
                          
                          <button 
                            className="action-btn delete"
                            title="Delete Interview"
                            onClick={() => handleDelete(interview.id)}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                        No upcoming interviews found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Completed Interviews Section */}
            <div className="header-with-action" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2.5rem', marginBottom: '1.5rem', minHeight: '42px' }}>
              <h2 style={{ margin: 0 }}>Completed Interviews</h2>
            </div>
            
            <div className="table-container">
              <table className="data-table">
                <thead>
                    <tr>
                      <th>CANDIDATE</th>
                      <th>ROLE</th>
                      <th>DATE & TIME</th>
                      <th>STATUS</th>
                      <th>VIOLATIONS</th>
                      <th>ACTION</th>
                    </tr>
                </thead>
                <tbody>
                  {completedInterviews.length > 0 ? completedInterviews.map((interview) => (
                    <tr key={interview.id}>
                      <td>
                        <div className="candidate-info">
                          <span>{interview.candidate}</span>
                        </div>
                      </td>
                      <td>{interview.role}</td>
                      <td>{interview.time}</td>
                        <td>
                          <span className={`status-badge ${interview.status.toLowerCase()}`}>
                            {interview.status}
                          </span>
                        </td>
                        <td>
                          {interview.violations > 0 ? (
                            <span style={{ background: '#fee2e2', color: '#ef4444', padding: '0.25rem 0.5rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                              {interview.violations} Warning{interview.violations > 1 ? 's' : ''}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>None</span>
                          )}
                        </td>
                        <td>
                          <div className="action-buttons">
                          <button 
                            className="action-btn"
                            title="View Notes"
                            style={{ background: '#f0fdf4', color: '#16a34a', padding: '0.4rem 0.75rem', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '500', cursor: 'pointer', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                            onClick={() => {
                              setCurrentCandidate(interview.candidate);
                              setCurrentNotes(interview.notes || 'No notes available for this candidate.');
                              setIsNotesModalOpen(true);
                            }}
                          >
                            <ClipboardList size={16} /> Notes
                          </button>
                          
                          <button 
                            className="action-btn delete"
                            title="Delete Interview"
                            onClick={() => handleDelete(interview.id)}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                        No completed interviews found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </>
          )}

          {activeTab === 'schedule' && (
            <div className="schedule-section">
              <div className="header-with-action" style={{ marginBottom: '2rem' }}>
                <h2>Today's Schedule</h2>
                <div style={{ color: 'var(--text-secondary)' }}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
              </div>
              <div className="timeline" style={{ position: 'relative', paddingLeft: '2rem', borderLeft: '2px solid var(--border-light)', marginLeft: '1rem' }}>
                {(() => {
                  const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  const todaysInterviews = interviews.filter(i => i.time.includes(todayStr));
                  return todaysInterviews.length > 0 ? todaysInterviews.map((interview, index) => (
                    <div key={interview.id} className="timeline-item" style={{ position: 'relative', marginBottom: '2rem' }}>
                      <div className="timeline-dot" style={{ position: 'absolute', left: '-2.4rem', top: '0', width: '1rem', height: '1rem', borderRadius: '50%', background: interview.status === 'Completed' ? 'var(--success)' : 'var(--accent-primary)', border: '3px solid white', boxShadow: '0 0 0 1px var(--border-light)' }}></div>
                      <div className="timeline-content" style={{ background: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                        <div>
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Clock size={16} /> {interview.time}
                        </div>
                        <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>{interview.role} Interview</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                          <span>{interview.candidate}</span>
                        </div>
                      </div>
                      <div>
                        {interview.status !== 'Completed' ? (
                          <button className="btn-primary" onClick={() => handleJoin(interview)}>Join Room</button>
                        ) : (
                          <div style={{ color: 'var(--success)', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <CheckCircle2 size={18} /> Completed
                          </div>
                        )}
                      </div>
                      </div>
                    </div>
                  )) : (
                    <div style={{ color: 'var(--text-secondary)' }}>No interviews scheduled for today.</div>
                  );
                })()}
              </div>
              
              <div className="header-with-action" style={{ marginTop: '3rem', marginBottom: '2rem' }}>
                <h2>Upcoming Schedule</h2>
                <div style={{ color: 'var(--text-secondary)' }}></div>
              </div>
              <div className="timeline" style={{ position: 'relative', paddingLeft: '2rem', borderLeft: '2px solid var(--border-light)', marginLeft: '1rem' }}>
                {(() => {
                  const todayStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  const upcomingInterviews = interviews.filter(i => !i.time.includes(todayStr) && i.status !== 'Completed');
                  return upcomingInterviews.length > 0 ? upcomingInterviews.map((interview, index) => (
                    <div key={interview.id} className="timeline-item" style={{ position: 'relative', marginBottom: '2rem' }}>
                      <div className="timeline-dot" style={{ position: 'absolute', left: '-2.4rem', top: '0', width: '1rem', height: '1rem', borderRadius: '50%', background: 'var(--accent-primary)', border: '3px solid white', boxShadow: '0 0 0 1px var(--border-light)' }}></div>
                      <div className="timeline-content" style={{ background: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                        <div>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Clock size={16} /> {interview.time}
                          </div>
                          <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>{interview.role} Interview</h3>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                            <span>{interview.candidate}</span>
                          </div>
                        </div>
                        <div>
                          <button className="btn-primary" onClick={() => handleJoin(interview)}>Join Room</button>
                        </div>
                      </div>
                    </div>
                  )) : (
                    <div style={{ color: 'var(--text-secondary)' }}>No  scheduled.</div>
                  );
                })()}
              </div>
            </div>
          )}

          {activeTab === 'candidates' && (
            <div className="candidates-section">
              <div className="header-with-action" style={{ marginBottom: '2rem' }}>
                <h2>Candidate Directory</h2>
              </div>
              <div className="candidates-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
                {Array.from(new Set(interviews.map(i => i.candidate))).map((candidateName, index) => {
                  const candidateInterviews = interviews.filter(i => i.candidate === candidateName);
                  const latestInterview = candidateInterviews[0];
                  return (
                    <div key={index} className="candidate-card" style={{ background: 'white', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div className="candidate-avatar" style={{ width: '48px', height: '48px', fontSize: '1.2rem', background: '#eef2ff', color: 'var(--accent-primary)' }}>
                          {candidateName.charAt(0)}
                        </div>
                        <div>
                          <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>{candidateName}</h3>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{candidateInterviews.length} Interview{candidateInterviews.length > 1 ? 's' : ''}</div>
                        </div>
                      </div>
                      <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '1rem', flex: 1 }}>
                        <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Latest Role:</div>
                        <div style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{latestInterview.role}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button 
                          className="btn-secondary" 
                          style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
                          onClick={() => {
                            let allNotes = '';
                            candidateInterviews.forEach(interview => {
                              const saved = interview.notes;
                              if (saved && saved.trim()) {
                                allNotes += `${interview.role} (${interview.status}) - ${saved.trim()}\n\n`;
                              }
                            });
                            setCurrentNotes(allNotes.trim() || 'No notes were saved for this candidate.');
                            setCurrentCandidate(candidateName);
                            setIsNotesModalOpen(true);
                          }}
                        >
                          <ClipboardList size={16} /> View Notes
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
              <div className="header-with-action" style={{ marginBottom: '2rem' }}>
                <h2>Platform Settings</h2>
                <button 
                  className="btn-primary" 
                  style={{ padding: '0.5rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: settingsSaved ? '#10b981' : '' }}
                  onClick={handleSaveSettings}
                  disabled={isSavingSettings}
                >
                  {isSavingSettings ? 'Saving...' : settingsSaved ? <><CheckCircle2 size={18} /> Saved!</> : 'Save Changes'}
                </button>
              </div>

              {settingsError && (
                <div style={{ marginBottom: '1.5rem', padding: '0.85rem 1rem', borderRadius: '8px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', fontSize: '0.9rem' }}>
                  {settingsError}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {/* Profile Section */}
                <div style={{ background: 'white', padding: '2rem', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                  <h3 style={{ marginBottom: '1.5rem', fontSize: '1.1rem', color: '#111827', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <User size={18} /> Personal Information
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div className="input-group">
                      <label>Full Name</label>
                      <input 
                        type="text" 
                        value={settings.name} 
                        onChange={e => setSettings({...settings, name: e.target.value})}
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-light)' }} 
                      />
                    </div>
                    <div className="input-group">
                      <label>Email Address</label>
                      <input 
                        type="email" 
                        value={settings.email} 
                        onChange={e => setSettings({...settings, email: e.target.value})}
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-light)' }} 
                      />
                    </div>
                  </div>
                </div>

                {/* Interview Preferences */}
                <div style={{ background: 'white', padding: '2rem', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                  <h3 style={{ marginBottom: '1.5rem', fontSize: '1.1rem', color: '#111827', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Video size={18} /> Interview Preferences
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '1.5rem', borderBottom: '1px solid var(--border-light)' }}>
                      <div>
                        <div style={{ fontWeight: '600', color: '#374151' }}>Strict Anti-Cheat Monitoring</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Automatically flag candidates when they leave the browser tab or disable their camera.</div>
                      </div>
                      <div 
                        onClick={() => setSettings({...settings, antiCheat: !settings.antiCheat})}
                        style={{ width: '44px', height: '24px', background: settings.antiCheat ? 'var(--accent-primary)' : '#e5e7eb', borderRadius: '12px', position: 'relative', cursor: 'pointer', transition: '0.2s' }}
                      >
                        <div style={{ width: '20px', height: '20px', background: 'white', borderRadius: '50%', position: 'absolute', top: '2px', left: settings.antiCheat ? '22px' : '2px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', transition: '0.2s' }}></div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: '600', color: '#374151' }}>Notifications</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Receive alerts when candidates join the waiting room early.</div>
                      </div>
                      <div 
                        onClick={() => setSettings({...settings, notifications: !settings.notifications})}
                        style={{ width: '44px', height: '24px', background: settings.notifications ? 'var(--accent-primary)' : '#e5e7eb', borderRadius: '12px', position: 'relative', cursor: 'pointer', transition: '0.2s' }}
                      >
                        <div style={{ width: '20px', height: '20px', background: 'white', borderRadius: '50%', position: 'absolute', top: '2px', left: settings.notifications ? '22px' : '2px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', transition: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </main>

      {/* Create Interview Modal */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => { setIsModalOpen(false); setEditingInterviewId(null); }}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingInterviewId ? 'Edit Interview' : 'Schedule New Interview'}</h2>
              <button className="close-btn" onClick={() => { setIsModalOpen(false); setEditingInterviewId(null); }}><X size={24} /></button>
            </div>
            <form onSubmit={handleCreateInterview} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="input-group">
                <label>Candidate Name</label>
                <input 
                  type="text" 
                  value={newCandidateName} 
                  onChange={(e) => setNewCandidateName(e.target.value)} 
                  required 
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-light)', outline: 'none' }}
                />
              </div>
              <div className="input-group">
                <label>Role</label>
                <input 
                  type="text" 
                  value={newRole} 
                  onChange={(e) => setNewRole(e.target.value)} 
                  required 
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-light)', outline: 'none' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="input-group">
                  <label>Date</label>
                  <input 
                    type="date" 
                    value={newDate} 
                    onChange={(e) => setNewDate(e.target.value)} 
                    required 
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-light)', outline: 'none' }}
                  />
                </div>
                <div className="input-group">
                  <label>Time</label>
                  <input 
                    type="time" 
                    value={newTime} 
                    onChange={(e) => setNewTime(e.target.value)} 
                    required 
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-light)', outline: 'none' }}
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => { setIsModalOpen(false); setEditingInterviewId(null); }}>Cancel</button>
                <button type="submit" className="btn-primary">{editingInterviewId ? 'Save Changes' : 'Schedule'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Notes Modal */}
      {isNotesModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0 }}>Notes: {currentCandidate}</h2>
              <button onClick={() => setIsNotesModalOpen(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <X size={24} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ background: '#f9fafb', padding: '1.5rem', borderRadius: '8px', minHeight: '200px', whiteSpace: 'pre-wrap', color: 'var(--text-primary)', border: '1px solid var(--border-light)', fontFamily: 'inherit', lineHeight: '1.6' }}>
                {currentNotes}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
