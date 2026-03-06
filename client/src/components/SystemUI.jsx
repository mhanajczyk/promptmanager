import React, { useState, useEffect, useCallback, createContext, useContext, useRef } from 'react';

// ============ Context ============
const SystemUIContext = createContext(null);

export function SystemUIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmData, setConfirmData] = useState(null);
  const idRef = useRef(0);

  const toast = useCallback((message, type = 'error') => {
    const id = ++idRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const confirm = useCallback((message) => {
    return new Promise((resolve) => {
      setConfirmData({ message, resolve });
    });
  }, []);

  const handleConfirm = (result) => {
    if (confirmData) confirmData.resolve(result);
    setConfirmData(null);
  };

  return (
    <SystemUIContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toasts */}
      <div className="pm-toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`pm-toast pm-toast-${t.type}`}>
            <div className="pm-toast-icon">
              {t.type === 'error' ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
              ) : t.type === 'success' ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
              )}
            </div>
            <span className="pm-toast-message">{t.message}</span>
            <button className="pm-toast-close" onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        ))}
      </div>

      {/* Confirm dialog */}
      {confirmData && (
        <div className="pm-confirm-overlay" onClick={() => handleConfirm(false)}>
          <div className="pm-confirm-dialog" onClick={e => e.stopPropagation()}>
            <div className="pm-confirm-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <p className="pm-confirm-message">{confirmData.message}</p>
            <div className="pm-confirm-actions">
              <button className="pm-btn pm-btn-ghost" onClick={() => handleConfirm(false)}>Anuluj</button>
              <button className="pm-btn pm-btn-danger" onClick={() => handleConfirm(true)} autoFocus>Usuń</button>
            </div>
          </div>
        </div>
      )}
    </SystemUIContext.Provider>
  );
}

export function useSystemUI() {
  const ctx = useContext(SystemUIContext);
  if (!ctx) throw new Error('useSystemUI must be inside SystemUIProvider');
  return ctx;
}
