import React, { useState, useRef, useEffect } from 'react';

// Browser-based WAV recorder helper
function bufferToWav(buffer) {
  let numOfChan = buffer.numberOfChannels,
      length = buffer.length * numOfChan * 2 + 44,
      bufferArr = new ArrayBuffer(length),
      view = new DataView(bufferArr),
      channels = [], i, sample,
      offset = 0,
      pos = 0;

  setUint32(0x46464952);                         // "RIFF"
  setUint32(length - 8);                         // File length - 8
  setUint32(0x45564157);                         // "WAVE"

  setUint32(0x20746d66);                         // "fmt " chunk
  setUint32(16);                                 // Chunk length
  setUint16(1);                                  // Sample format
  setUint16(numOfChan);                          // Channel count
  setUint32(buffer.sampleRate);                  // Sample rate
  setUint32(buffer.sampleRate * numOfChan * 2);  // Byte rate
  setUint16(numOfChan * 2);                      // Block align
  setUint16(16);                                 // Bits per sample

  setUint32(0x61746164);                         // "data" chunk
  setUint32(length - pos - 4);                   // Chunk length

  for (i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < length) {
    for (i = 0; i < numOfChan; i++) {
      sample = Math.max(-1, Math.min(1, channels[i][offset]));
      sample = (sample < 0 ? sample * 0x8000 : sample * 0x7FFF);
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([bufferArr], { type: "audio/wav" });

  function setUint32(data) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
  function setUint16(data) {
    view.setUint16(pos, data, true);
    pos += 2;
  }
}

export default function CustomerUI({ navigate }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'assistant',
      text: "Hello! I'm here to help you. What can I do for you today?",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      avatar: '/img/logo.png'
    }
  ]);
  const [inputText, setInputText] = useState('');
  
  // Voice & Mic state
  const [recording, setRecording] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'listening' | 'processing' | 'success' | 'error', text: '' }
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micAlwaysOn, setMicAlwaysOn] = useState(true);
  const [isSpeakingOrProcessing, setIsSpeakingOrProcessing] = useState(false);
  const [activeLanguage, setActiveLanguage] = useState('English (US)');
  
  // Refs
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioContextRef = useRef(null);
  const chatBottomRef = useRef(null);
  const wsRef = useRef(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, statusBanner, liveTranscript]);

  // Always-on mic loop handler
  useEffect(() => {
    if (micAlwaysOn && !isSpeakingOrProcessing && !recording) {
      const timer = setTimeout(() => {
        startRecording();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [micAlwaysOn, isSpeakingOrProcessing, recording]);

  // Handle client-side TTS fallback using browser's Web Speech API
  const speakTextClientSide = (text, languagePreference, onFinished) => {
    if (!('speechSynthesis' in window)) {
      if (onFinished) onFinished();
      return;
    }
    
    // Cancel any current speaking
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Attempt to map language code
    if (languagePreference && languagePreference.includes('Bengali')) {
      utterance.lang = 'bn-IN';
    } else {
      utterance.lang = 'en-US';
    }

    // Find matching voice
    const voices = window.speechSynthesis.getVoices();
    if (utterance.lang.startsWith('bn')) {
      const bnVoice = voices.find(v => v.lang.startsWith('bn'));
      if (bnVoice) utterance.voice = bnVoice;
    } else {
      const enVoice = voices.find(v => v.lang.startsWith('en'));
      if (enVoice) utterance.voice = enVoice;
    }

    utterance.onend = () => {
      if (onFinished) onFinished();
    };
    utterance.onerror = () => {
      if (onFinished) onFinished();
    };

    window.speechSynthesis.speak(utterance);
  };

  // Start Mic Recording & WebSocket streaming
  const startRecording = async () => {
    audioChunksRef.current = [];
    setLiveTranscript('');
    setStatusBanner({ type: 'listening', text: 'Listening... Speak now.' });
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      // Connect to WebSocket proxy on backend for real-time speech transcription
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      const langParam = activeLanguage.includes('Bengali') ? 'bn' : 'en-US';
      const wsUrl = `${protocol}//${host}/api/ws/transcribe?language=${langParam}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("WebSocket connected for speech streaming");
      };

      ws.onmessage = (event) => {
        try {
          const res = JSON.parse(event.data);
          const transcript = res.channel?.alternatives?.[0]?.transcript;
          if (transcript) {
            setLiveTranscript(transcript);
          }
          // If Deepgram streaming API reports speech has ended (utterance_end), stop recording
          if (res.speech_final === true) {
            console.log("Deepgram speech final detected. Completing utterance.");
            stopRecording();
          }
        } catch (e) {
          console.error("Error parsing streaming transcription message:", e);
        }
      };

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
          // Stream raw audio packet to WebSocket
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(event.data);
          }
        }
      };

      mediaRecorder.onstop = async () => {
        setStatusBanner({ type: 'processing', text: 'Processing voice pattern...' });
        setIsSpeakingOrProcessing(true); // Lock mic restarting during processing

        const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType });
        stream.getTracks().forEach(track => track.stop());

        // Close WebSocket connection
        if (ws.readyState === WebSocket.OPEN) {
          ws.close();
        }

        try {
          if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
          }
          const arrayBuffer = await audioBlob.arrayBuffer();
          const decodedBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
          
          const wavBlob = bufferToWav(decodedBuffer);
          const wavFile = new File([wavBlob], "query.wav", { type: "audio/wav" });
          
          await uploadVoiceQuery(wavFile);
        } catch (err) {
          console.error("WAV translation failed, falling back to raw recording format:", err);
          const webmFile = new File([audioBlob], "query.webm", { type: audioBlob.type });
          await uploadVoiceQuery(webmFile);
        }
      };

      mediaRecorder.start(250); // Slice every 250ms for live transcription feed
      setRecording(true);
    } catch (err) {
      setStatusBanner({ type: 'error', text: 'Microphone access denied.' });
      setTimeout(() => setStatusBanner(null), 3000);
      setIsSpeakingOrProcessing(false);
    }
  };

  // Stop Mic Recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
    setRecording(false);
  };

  const handleMicToggle = () => {
    if (recording) {
      stopRecording();
      setMicAlwaysOn(false);
      setStatusBanner(null);
    } else {
      setMicAlwaysOn(true);
    }
  };

  // Send Voice File to FastAPI Backend
  const uploadVoiceQuery = async (audioFile) => {
    const formData = new FormData();
    formData.append('voice', audioFile);

    try {
      const response = await fetch('/api/customer/chat', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        if (data.recognized) {
          // Voice recognized!
          setStatusBanner({ type: 'success', text: `Voice recognized: ${data.user_name}` });
          setTimeout(() => setStatusBanner(null), 4000);

          // Update active language preference for subsequent recordings
          setActiveLanguage(data.language_preference || 'English (US)');

          // Add User speech bubble
          const userMsg = {
            id: Date.now(),
            sender: 'user',
            text: data.transcript || '[Spoken Query]',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            avatar: data.user_image || '/img/logo.png'
          };

          // Add Assistant response bubble
          const assistantMsg = {
            id: Date.now() + 1,
            sender: 'assistant',
            text: data.response,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            avatar: '/img/logo.png'
          };

          setMessages(prev => [...prev, userMsg, assistantMsg]);

          // Handle speech synthesis playback
          if (data.speak) {
            if (data.audio_url) {
              const audio = new Audio(data.audio_url);
              audio.onended = () => {
                setIsSpeakingOrProcessing(false);
              };
              audio.onerror = () => {
                setIsSpeakingOrProcessing(false);
              };
              audio.play().catch(e => {
                console.error("Audio playback blocked, calling WebSpeech synthesis:", e);
                speakTextClientSide(data.response, data.language_preference, () => {
                  setIsSpeakingOrProcessing(false);
                });
              });
            } else {
              speakTextClientSide(data.response, data.language_preference, () => {
                setIsSpeakingOrProcessing(false);
              });
            }
          } else {
            setIsSpeakingOrProcessing(false);
          }
        } else {
          // Voice not recognized
          setStatusBanner({ type: 'error', text: 'Voice unrecognized' });
          setTimeout(() => setStatusBanner(null), 4000);

          const errorMsg = {
            id: Date.now(),
            sender: 'assistant',
            text: 'Sorry, voice not recognized.',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            avatar: '/img/logo.png'
          };
          setMessages(prev => [...prev, errorMsg]);

          speakTextClientSide('Sorry, voice not recognized.', 'English (US)', () => {
            setIsSpeakingOrProcessing(false);
          });
        }
      } else {
        setStatusBanner({ type: 'error', text: 'Server error during voice recognition' });
        setTimeout(() => setStatusBanner(null), 3000);
        setIsSpeakingOrProcessing(false);
      }
    } catch (err) {
      console.error(err);
      setStatusBanner({ type: 'error', text: 'Network connection failed' });
      setTimeout(() => setStatusBanner(null), 3000);
      setIsSpeakingOrProcessing(false);
    }
  };

  // Mock typed message handler
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      avatar: '/img/logo.png'
    };

    const assistantMsg = {
      id: Date.now() + 1,
      sender: 'assistant',
      text: 'To interact, please use the microphone to verify your voice profile. The assistant works only when voice recognition happens.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      avatar: '/img/logo.png'
    };

    setMessages(prev => [...prev, userMsg, assistantMsg]);
    setInputText('');
    setIsSpeakingOrProcessing(true);
    
    speakTextClientSide('To interact, please use the microphone to verify your voice profile.', 'English (US)', () => {
      setIsSpeakingOrProcessing(false);
    });
  };

  return (
    <div className="customer-layout">
      {/* Customer Header */}
      <div className="customer-header">
        <img src="/img/logo.png" alt="Expresar Logo" className="customer-logo-img" />
        
        <button 
          onClick={() => {
            stopRecording();
            setMicAlwaysOn(false);
            navigate('/admin');
          }}
          style={{
            position: 'absolute',
            right: '24px',
            fontSize: '13px',
            background: 'rgba(255, 255, 255, 0.5)',
            border: '1px solid rgba(255, 255, 255, 0.5)',
            padding: '6px 14px',
            borderRadius: '20px',
            fontWeight: 600,
            backdropFilter: 'blur(5px)',
            cursor: 'pointer'
          }}
        >
          Admin Console
        </button>
      </div>

      {/* Messages Feed */}
      <div className="customer-chat-container">
        {messages.map((msg) => (
          <div key={msg.id} className={`msg-row ${msg.sender}`}>
            <img src={msg.avatar} alt="Profile" className="msg-avatar" />
            <div>
              <div className="msg-bubble">
                {msg.text}
              </div>
              <div className="msg-meta">
                {msg.time}
              </div>
            </div>
          </div>
        ))}
        {/* Real-time live transcription bubble */}
        {recording && liveTranscript && (
          <div className="msg-row user interim">
            <div className="msg-bubble interim-bubble" style={{ fontStyle: 'italic', opacity: 0.85, background: 'rgba(2, 132, 199, 0.15)', border: '1px dashed var(--primary)' }}>
              {liveTranscript}...
            </div>
          </div>
        )}
        <div ref={chatBottomRef} />
      </div>

      {/* Footer controls & input */}
      <div className="customer-footer">
        {statusBanner && (
          <div className={`recognition-status-banner banner-${statusBanner.type}`}>
            {statusBanner.type === 'listening' && (
              <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'red', marginRight: '6px', animation: 'pulse-recording 1s infinite' }}></span>
            )}
            {statusBanner.text}
          </div>
        )}

        <form className="chat-input-bar" onSubmit={handleSendMessage}>
          <input
            type="text"
            placeholder="Type or click the microphone to speak..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          
          {recording ? (
            <button 
              type="button" 
              className="chat-action-btn btn-mic-active"
              onClick={handleMicToggle}
              title="Manually turn off microphone"
              style={{ backgroundColor: 'red', color: 'white' }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style={{ width: '20px', height: '20px' }}>
                <rect x="6" y="6" width="8" height="8" rx="1" />
              </svg>
            </button>
          ) : (
            <button 
              type="button" 
              className="chat-action-btn"
              onClick={handleMicToggle}
              title="Turn on microphone always-on loop"
              style={{ backgroundColor: !micAlwaysOn ? '#6b7280' : 'var(--primary)' }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style={{ width: '22px', height: '22px' }}>
                <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm3 12a7 7 0 100-14 7 7 0 000 14z" clipRule="evenodd" />
              </svg>
            </button>
          )}

          <button type="submit" className="btn-send">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" style={{ width: '18px', height: '18px', transform: 'rotate(90deg)' }}>
              <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}
