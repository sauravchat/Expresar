import React, { useState, useEffect } from 'react';
import VoiceConfigModal from './VoiceConfigModal';
import SystemPreferences from './SystemPreferences';

export default function AdminDashboard({ onLogout, navigate }) {
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard or preferences
  const [profiles, setProfiles] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [adminName, setAdminName] = useState('Admin');

  // Fetch admin name from the backend XML endpoint
  useEffect(() => {
    const fetchAdminInfo = async () => {
      try {
        const response = await fetch('/api/auth/admin-info');
        if (response.ok) {
          const data = await response.json();
          setAdminName(data.username);
        }
      } catch (err) {
        console.error("Error fetching admin info:", err);
      }
    };
    fetchAdminInfo();
  }, []);

  // Fetch profiles on mount or when tab is active
  const fetchProfiles = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/profiles');
      if (response.ok) {
        const data = await response.json();
        setProfiles(data);
      }
    } catch (err) {
      console.error("Error fetching profiles:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfiles();
  }, [activeTab]);

  const handleAddNewProfile = () => {
    setSelectedProfile(null);
    setIsModalOpen(true);
  };

  const handleEditProfile = (profile) => {
    setSelectedProfile(profile);
    setIsModalOpen(true);
  };

  const handleSaveProfile = (savedProfile) => {
    // Refresh profiles list
    fetchProfiles();
    setIsModalOpen(false);
  };

  const handleDeleteProfile = (profileId) => {
    setProfiles(profiles.filter(p => p.id !== profileId));
    setIsModalOpen(false);
  };

  const handleDeleteClick = async (profile) => {
    if (window.confirm(`Are you sure you want to delete the voice profile configuration for "${profile.name}"?`)) {
      try {
        const response = await fetch(`/api/profiles/${profile.id}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          fetchProfiles();
        } else {
          alert("Failed to delete profile configuration");
        }
      } catch (err) {
        console.error("Error deleting profile:", err);
        alert("Error deleting profile: " + err.message);
      }
    }
  };

  // Filter profiles based on search
  const filteredProfiles = profiles.filter(profile =>
    profile.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return dateString;
    }
  };

  return (
    <div className="admin-layout">
      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div className="sidebar-logo">
          <img src="/img/logo.png" alt="Expresar Logo" style={{ height: '32px', width: 'auto' }} />
          <span className="sidebar-logo-text">Expresar</span>
        </div>
        
        <ul className="sidebar-menu">
          <li>
            <button 
              className={`menu-item ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
              style={{ width: '100%', textAlign: 'left' }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" />
              </svg>
              Dashboard
            </button>
          </li>
          
          <li>
            <button 
              className="menu-item disabled"
              style={{ width: '100%', textAlign: 'left' }}
              disabled
              title="Voice Profiles tab is merged under Dashboard"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Voice Profiles
            </button>
          </li>
          
          <li>
            <button 
              className={`menu-item ${activeTab === 'preferences' ? 'active' : ''}`}
              onClick={() => setActiveTab('preferences')}
              style={{ width: '100%', textAlign: 'left' }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              System Preferences
            </button>
          </li>
          
          <li>
            <a href="#disabled" className="menu-item disabled" onClick={(e) => e.preventDefault()}>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              User Management
            </a>
          </li>
          
          <li>
            <a href="#disabled" className="menu-item disabled" onClick={(e) => e.preventDefault()}>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Analytics
            </a>
          </li>
        </ul>

        {/* Log Out */}
        <button 
          onClick={onLogout}
          className="menu-item"
          style={{ width: '100%', textAlign: 'left', marginTop: 'auto', border: '1px solid var(--border-color)' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Log Out
        </button>
      </div>

      {/* Main Content Pane */}
      <div className="main-content">
        {/* Header Profile Badge */}
        <div className="content-header">
          <button 
            onClick={() => navigate('/')}
            style={{ fontSize: '14px', color: '#0284c7', fontWeight: 600 }}
          >
            ← Open Customer UI
          </button>
          
          <div className="user-profile-badge">
            <div className="admin-avatar-placeholder">
              {adminName.substring(0, 2).toUpperCase()}
            </div>
            <span className="user-profile-name">{adminName} (Admin)</span>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ width: '18px', height: '18px', color: 'var(--text-muted)' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            </svg>
          </div>
        </div>

        {/* View Switcher */}
        {activeTab === 'dashboard' ? (
          <div className="dashboard-card">
            <div className="dashboard-title-bar">
              <h2>Voice Profile Management Dashboard</h2>
              
              <div style={{ display: 'flex', gap: '12px' }}>
                <div className="search-bar">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Search profile name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                
                <button className="btn btn-primary" onClick={handleAddNewProfile}>
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ width: '18px', height: '18px' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add New Voice Profile
                </button>
              </div>
            </div>

            <div className="table-container">
              {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading profiles...</div>
              ) : filteredProfiles.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No voice profiles found. Click "Add New Voice Profile" to create one.
                </div>
              ) : (
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Profile</th>
                      <th>Voice Status</th>
                      <th>Output Pref.</th>
                      <th>Language</th>
                      <th>Last Updated</th>
                      <th>Management Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProfiles.map((profile) => (
                      <tr key={profile.id} onClick={() => handleEditProfile(profile)} style={{ cursor: 'pointer' }}>
                        <td>
                          <div className="profile-cell">
                            <img 
                              src={profile.image_path || '/img/logo.png'} 
                              alt={profile.name} 
                              className="profile-avatar" 
                            />
                            <span className="profile-name">{profile.name}</span>
                          </div>
                        </td>
                        <td>
                          <div className="voice-status-cell">
                            <span className={`status-indicator ${profile.voice_status === 'Recorded' ? 'status-recorded' : 'status-empty'}`}>
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style={{ width: '14px', height: '14px' }}>
                                <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm3 12a7 7 0 100-14 7 7 0 000 14z" clipRule="evenodd" />
                              </svg>
                              {profile.voice_status}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: '13px', fontWeight: 500 }}>
                            {profile.output_preference || 'Text'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                            {profile.language_preference || 'English (US)'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                            {formatDate(profile.last_updated)}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px' }} onClick={(e) => e.stopPropagation()}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '6px 12px', fontSize: '12px' }}
                              onClick={() => handleEditProfile(profile)}
                            >
                              Edit Configuration
                            </button>
                            <button 
                              className="btn btn-danger" 
                              style={{ padding: '6px 12px', fontSize: '12px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                              onClick={() => handleDeleteClick(profile)}
                            >
                              Delete Configuration
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : (
          <SystemPreferences />
        )}
      </div>

      {/* Voice Configuration Modal Popup */}
      {isModalOpen && (
        <VoiceConfigModal
          profile={selectedProfile}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveProfile}
          onDelete={handleDeleteProfile}
        />
      )}
    </div>
  );
}
