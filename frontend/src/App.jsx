import React, { useState, useEffect } from 'react';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import CustomerUI from './components/CustomerUI';

function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('adminToken'));

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    setIsAuthenticated(false);
    navigate('/admin');
  };

  // Path routing
  if (currentPath === '/admin') {
    if (isAuthenticated) {
      // If already logged in, redirect to dashboard
      setTimeout(() => navigate('/admin/dashboard'), 0);
      return <div className="loading-screen" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Redirecting to dashboard...</div>;
    }
    return <AdminLogin onLoginSuccess={handleLoginSuccess} navigate={navigate} />;
  }

  if (currentPath === '/admin/dashboard') {
    if (!isAuthenticated) {
      // If not logged in, redirect to login
      setTimeout(() => navigate('/admin'), 0);
      return <div className="loading-screen" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Redirecting to login...</div>;
    }
    return <AdminDashboard onLogout={handleLogout} navigate={navigate} />;
  }

  // Default to customer interface
  return <CustomerUI navigate={navigate} />;
}

export default App;
