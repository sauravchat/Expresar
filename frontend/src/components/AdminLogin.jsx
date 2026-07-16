import React, { useState } from 'react';

export default function AdminLogin({ onLoginSuccess, navigate }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('username', username);
      formData.append('password', password);

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (response.ok && data.success) {
        localStorage.setItem('adminToken', data.token);
        localStorage.setItem('adminUser', data.username);
        onLoginSuccess();
        navigate('/admin/dashboard');
      } else {
        setError(data.detail || 'Invalid username or password');
      }
    } catch (err) {
      setError('Connection to backend failed. Make sure FastAPI is running.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <img src="/img/logo.png" alt="Expresar Logo" className="login-logo" />
        <div className="login-header">
          <h2>Expresar Admin Console</h2>
          <p>Please enter your credentials to log in</p>
        </div>
        
        {error && (
          <div style={{
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            padding: '10px 14px',
            borderRadius: '6px',
            fontSize: '13px',
            width: '100%',
            marginBottom: '16px',
            textAlign: 'center',
            border: '1px solid #fecaca'
          }}>
            {error}
          </div>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>
          <button 
            type="submit" 
            className="btn btn-primary"
            style={{ marginTop: '10px', width: '100%' }}
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Log In'}
          </button>
        </form>
        
        <button
          onClick={() => navigate('/')}
          style={{
            marginTop: '20px',
            fontSize: '13px',
            color: '#0284c7',
            fontWeight: 500
          }}
        >
          ← Go to Customer UI
        </button>
      </div>
    </div>
  );
}
