import React, { useState, useEffect, useRef } from 'react';

export default function VoiceConfigModal({ profile, onClose, onSave, onDelete }) {
  const isEdit = !!profile;
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('English (US)');
  const [outputPreference, setOutputPreference] = useState('Text'); // Text or Voice
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('/img/logo.png'); // Default preview
  
  // Voice Recording states
  const [recording, setRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [voiceFile, setVoiceFile] = useState(null);
  const [voiceStatus, setVoiceStatus] = useState('Empty');
  const [voicePreviewUrl, setVoicePreviewUrl] = useState(null);
  const [isTooShort, setIsTooShort] = useState(false);
  
  const fileInputRef = useRef(null);
  const audioPreviewRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);

  // Populate data if editing
  useEffect(() => {
    if (isEdit && profile) {
      setName(profile.name || '');
      setLanguage(profile.language_preference || 'English (US)');
      setOutputPreference(profile.output_preference || 'Text');
      setVoiceStatus(profile.voice_status || 'Empty');
      if (profile.image_path) {
        setImagePreview(profile.image_path);
      }
      if (profile.voice_sample_path) {
        setVoicePreviewUrl(profile.voice_sample_path);
      }
    }
  }, [profile, isEdit]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Avatar Image Handler
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  // Time formatter (MM:SS)
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Microphone voice recorder
  const startRecording = async () => {
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      
      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const duration = recordingTime;
        
        // Enforce 3-sec warning
        if (duration < 3) {
          setIsTooShort(true);
        } else {
          setIsTooShort(false);
        }

        setVoiceFile(audioBlob);
        setVoiceStatus('Recorded');
        setVoicePreviewUrl(URL.createObjectURL(audioBlob));
        
        // Stop all track usage
        stream.getTracks().forEach(track => track.stop());
      };

      setRecording(true);
      setRecordingTime(0);
      setIsTooShort(false);
      
      // Start time counter
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => {
          if (prev >= 120) { // Limit 2 mins
            stopRecording();
            return 120;
          }
          return prev + 1;
        });
      }, 1000);

      mediaRecorderRef.current.start();
    } catch (err) {
      alert("Microphone permission denied or audio device not found: " + err.message);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  // Reset/Remove recorded sample
  const removeRecordedSample = () => {
    setVoiceFile(null);
    setVoiceStatus('Empty');
    setVoicePreviewUrl(null);
    setIsTooShort(false);
  };

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Name is required");
      return;
    }
    
    // Voice sample is mandatory for new profiles
    if (!isEdit && !voiceFile) {
      alert("Voice sample is required for creating a new voice profile.");
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('output_preference', outputPreference);
    formData.append('language_preference', language);
    
    if (imageFile) {
      formData.append('image', imageFile);
    }
    if (voiceFile) {
      formData.append('voice_sample', voiceFile);
    }

    try {
      const url = isEdit ? `/api/profiles/${profile.id}` : '/api/profiles';
      const method = isEdit ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method: method,
        body: formData
      });

      if (response.ok) {
        const savedProfile = await response.json();
        onSave(savedProfile);
      } else {
        const errData = await response.json();
        alert("Failed to save profile: " + (errData.detail || response.statusText));
      }
    } catch (err) {
      alert("Network error: " + err.message);
    }
  };

  // Delete Action
  const handleDeleteClick = async () => {
    if (window.confirm(`Are you sure you want to delete profile for ${name}?`)) {
      try {
        const response = await fetch(`/api/profiles/${profile.id}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          onDelete(profile.id);
        } else {
          alert("Failed to delete profile");
        }
      } catch (err) {
        alert("Network error: " + err.message);
      }
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3>{isEdit ? `Voice Configuration for ${name || 'User'}` : 'Voice Configuration'}</h3>
          <button className="modal-close-btn" onClick={onClose}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ width: '24px', height: '24px' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Avatar Image Uploader */}
            <div className="avatar-uploader-container">
              <img src={imagePreview} alt="Profile Preview" className="avatar-preview-lg" />
              <button 
                type="button" 
                className="btn-upload-avatar"
                onClick={() => fileInputRef.current.click()}
              >
                Upload Image
              </button>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept="image/*"
                onChange={handleImageChange}
              />
            </div>

            {/* Name Input */}
            <div className="form-group">
              <label htmlFor="modal-name">
                Name <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                id="modal-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter profile name"
                required
              />
            </div>

            {/* Language Selection */}
            <div className="form-group">
              <label htmlFor="modal-language">Language Preference</label>
              <select
                id="modal-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="English (US)">English (US)</option>
                <option value="Bengali">Bengali</option>
              </select>
            </div>

            {/* Voice Recorder */}
            <div className="form-group">
              <label>
                Voice Sample Enrollment (Max 2 mins) <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div className="voice-record-card">
                <div className="voice-record-controls">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {recording ? (
                      <button 
                        type="button" 
                        className="record-btn-round recording"
                        onClick={stopRecording}
                        title="Stop Recording"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" style={{ width: '20px', height: '20px' }}>
                          <rect x="6" y="6" width="12" height="12" rx="2" />
                        </svg>
                      </button>
                    ) : (
                      <button 
                        type="button" 
                        className="record-btn-round"
                        onClick={startRecording}
                        title="Start Recording"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" style={{ width: '22px', height: '22px' }}>
                          <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                          <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                        </svg>
                      </button>
                    )}
                    
                    {voiceStatus === 'Recorded' && (
                      <button 
                        type="button"
                        className="btn"
                        style={{ padding: '6px 12px', fontSize: '12px', backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' }}
                        onClick={removeRecordedSample}
                      >
                        Remove Voice Sample
                      </button>
                    )}
                  </div>

                  <div className="voice-status-text" style={{ marginLeft: '10px' }}>
                    {recording ? `Recording: ${formatTime(recordingTime)}` : `Voice Status: ${voiceStatus}`}
                  </div>
                </div>

                {/* Animated Waveform Visualizer */}
                <div className="waveform-container">
                  {recording ? (
                    <>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.1s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.3s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.5s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.2s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.4s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.1s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.6s' }}></div>
                      <div className="waveform-bar animate" style={{ animationDelay: '0.3s' }}></div>
                    </>
                  ) : (
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {voiceStatus === 'Recorded' ? 'Voice footprint ready for matching' : 'No sample registered'}
                    </span>
                  )}
                </div>

                {/* Playback & Validation warnings */}
                {voicePreviewUrl && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <audio 
                      ref={audioPreviewRef}
                      src={voicePreviewUrl} 
                      controls 
                      style={{ width: '100%', height: '36px' }}
                    />
                    
                    {isTooShort && (
                      <div style={{
                        color: '#b45309',
                        backgroundColor: '#fffbeb',
                        padding: '6px 10px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        border: '1px solid #fef3c7'
                      }}>
                        ⚠️ Retake Voice Sample - Sample is too short (min 3 seconds recommended for recognition).
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Output Preference Toggle */}
            <div className="output-preference-switch">
              <span className="switch-label">Response Preference</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '13px', color: outputPreference === 'Text' ? 'var(--primary)' : 'var(--text-muted)', fontWeight: outputPreference === 'Text' ? '600' : '400' }}>Text</span>
                <label className="switch-container">
                  <input
                    type="checkbox"
                    checked={outputPreference === 'Voice'}
                    onChange={(e) => setOutputPreference(e.target.checked ? 'Voice' : 'Text')}
                  />
                  <span className="slider"></span>
                </label>
                <span style={{ fontSize: '13px', color: outputPreference === 'Voice' ? 'var(--primary)' : 'var(--text-muted)', fontWeight: outputPreference === 'Voice' ? '600' : '400' }}>Voice</span>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            {isEdit && (
              <button 
                type="button" 
                className="btn btn-danger"
                style={{ marginRight: 'auto' }}
                onClick={handleDeleteClick}
              >
                Delete Profile
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close Profile
            </button>
            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
