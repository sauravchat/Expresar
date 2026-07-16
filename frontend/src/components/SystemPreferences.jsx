import React, { useState, useEffect } from 'react';

export default function SystemPreferences() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [systemName, setSystemName] = useState('Expresar AI Console');
  const [timezone, setTimezone] = useState('Checking...');
  const [defaultVoice, setDefaultVoice] = useState('Emily');
  const [aiModel, setAiModel] = useState('Deepgram');
  const [profileRetention, setProfileRetention] = useState('90 Days');
  const [sampleRetention, setSampleRetention] = useState('90 Days');
  const [notification, setNotification] = useState('');

  // Fetch preferences and timezone on mount
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch timezone
        const tzRes = await fetch('/api/preferences/timezone');
        const tzData = await tzRes.json();
        if (tzRes.ok) {
          setTimezone(tzData.timezone);
        }

        // Fetch preferences
        const prefRes = await fetch('/api/preferences');
        const prefData = await prefRes.json();
        if (prefRes.ok && prefData) {
          setSystemName(prefData.system_name || 'Expresar AI Console');
          setDefaultVoice(prefData.default_voice || 'Emily');
          setAiModel(prefData.ai_model || 'Deepgram');
          setProfileRetention(prefData.profile_retention || '90 Days');
          setSampleRetention(prefData.sample_retention || '90 Days');
        }
      } catch (err) {
        console.error("Error fetching system preferences:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotification('');

    try {
      const formData = new FormData();
      formData.append('system_name', systemName);
      formData.append('default_voice', defaultVoice);
      formData.append('ai_model', aiModel);
      formData.append('profile_retention', profileRetention);
      formData.append('sample_retention', sampleRetention);

      const response = await fetch('/api/preferences', {
        method: 'PUT',
        body: formData,
      });

      if (response.ok) {
        setNotification('Preferences saved successfully!');
        setTimeout(() => setNotification(''), 4000);
      } else {
        alert("Failed to save preferences");
      }
    } catch (err) {
      alert("Error saving preferences: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '24px', textAlign: 'center' }}>Loading preferences...</div>;
  }

  return (
    <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
      <div className="dashboard-title-bar">
        <h2>System Preferences</h2>
      </div>

      {notification && (
        <div style={{
          backgroundColor: '#d1fae5',
          color: '#065f46',
          padding: '12px 16px',
          borderRadius: '8px',
          fontSize: '14px',
          fontWeight: 500,
          marginBottom: '16px',
          border: '1px solid #a7f3d0',
          transition: 'all 0.3s ease'
        }}>
          ✅ {notification}
        </div>
      )}

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div className="preferences-grid">
          {/* General Information */}
          <div className="preference-card">
            <h3 className="preference-card-title">General System Information</h3>
            
            <div className="form-group">
              <label htmlFor="system-name">System Name</label>
              <input
                type="text"
                id="system-name"
                value={systemName}
                onChange={(e) => setSystemName(e.target.value)}
                placeholder="Enter system name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="system-timezone">System Timezone</label>
              <input
                type="text"
                id="system-timezone"
                value={timezone}
                readOnly
                style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: 'var(--text-muted)' }}
              />
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Picked up automatically from the system where the program runs.
              </span>
            </div>
          </div>

          {/* Data Policies & Logging */}
          <div className="preference-card">
            <h3 className="preference-card-title">Data Policies & Logging</h3>
            
            <div className="form-group">
              <label htmlFor="profile-retention">Profile Data Retention</label>
              <select
                id="profile-retention"
                value={profileRetention}
                onChange={(e) => setProfileRetention(e.target.value)}
              >
                <option value="7 Days">7 Days</option>
                <option value="1 Month">1 Month</option>
                <option value="90 Days">90 Days</option>
                <option value="6 Months">6 Months</option>
                <option value="12 Months">12 Months</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="sample-retention">Voice Sample Retention</label>
              <select
                id="sample-retention"
                value={sampleRetention}
                onChange={(e) => setSampleRetention(e.target.value)}
              >
                <option value="7 Days">7 Days</option>
                <option value="1 Month">1 Month</option>
                <option value="90 Days">90 Days</option>
                <option value="6 Months">6 Months</option>
                <option value="12 Months">12 Months</option>
              </select>
            </div>
          </div>
        </div>

        {/* Global Default Voice & AI */}
        <div className="preference-card" style={{ maxWidth: '100%' }}>
          <h3 className="preference-card-title">Global Default Voice & AI</h3>
          <div className="preferences-grid" style={{ gridTemplateColumns: '1fr 1fr', padding: '0', border: 'none', gap: '20px' }}>
            <div className="form-group">
              <label htmlFor="default-voice">Default Voice Response</label>
              <select
                id="default-voice"
                value={defaultVoice}
                onChange={(e) => setDefaultVoice(e.target.value)}
              >
                <option value="Emily">Emily - Conversational English (US)</option>
                <option value="Steve">Steve - Conversational English (US)</option>
                <option value="Puja">Puja - Conversational Bengali</option>
                <option value="Rony">Rony - Conversational Bengali</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="ai-model">AI Speech Processing Model</label>
              <select
                id="ai-model"
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
              >
                <option value="Deepgram">Deepgram (Default)</option>
                <option value="Whisper">Whisper (OpenAI)</option>
              </select>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '10px' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save All Preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}
