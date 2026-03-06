import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { checkAuth, getCurrentUser } from './api';
import { SystemUIProvider } from './components/SystemUI';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Project from './pages/Project';

function getInitialTheme() {
  const saved = localStorage.getItem('pm_theme');
  if (saved) return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [authed, setAuthed] = useState(null);
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pm_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');

  useEffect(() => {
    checkAuth().then(ok => {
      setAuthed(ok);
      if (ok) setUser(getCurrentUser());
    });
  }, []);

  const handleLogin = () => {
    setAuthed(true);
    setUser(getCurrentUser());
  };

  if (authed === null) {
    return <div className="pm-loading">Ladowanie...</div>;
  }

  if (!authed) {
    return (
      <SystemUIProvider>
        <Login onLogin={handleLogin} theme={theme} toggleTheme={toggleTheme} />
      </SystemUIProvider>
    );
  }

  return (
    <SystemUIProvider>
      <Routes>
        <Route path="/" element={<Dashboard onLogout={() => { setAuthed(false); setUser(null); }} user={user} theme={theme} toggleTheme={toggleTheme} />} />
        <Route path="/project/:projectId" element={<Project user={user} theme={theme} toggleTheme={toggleTheme} />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </SystemUIProvider>
  );
}
