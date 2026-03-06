import React, { useState, useRef, useEffect } from 'react';
import { login } from '../api';

export default function Login({ onLogin, theme, toggleTheme }) {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const inputRefs = [useRef(), useRef(), useRef(), useRef()];

  useEffect(() => {
    inputRefs[0].current?.focus();
  }, []);

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...digits];
    newDigits[index] = value.slice(-1);
    setDigits(newDigits);
    setError(false);

    if (value && index < 3) {
      inputRefs[index + 1].current?.focus();
    }

    if (value && index === 3) {
      const pin = newDigits.join('');
      if (pin.length === 4) {
        submitPin(pin);
      }
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (pasted.length === 4) {
      const newDigits = pasted.split('');
      setDigits(newDigits);
      inputRefs[3].current?.focus();
      submitPin(pasted);
    }
  };

  const submitPin = async (pin) => {
    setLoading(true);
    setError(false);
    try {
      await login(pin);
      onLogin();
    } catch {
      setError(true);
      setShake(true);
      setTimeout(() => {
        setShake(false);
        setDigits(['', '', '', '']);
        inputRefs[0].current?.focus();
      }, 500);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pm-login-page">
      <button className="pm-btn-icon pm-theme-toggle-login" onClick={toggleTheme} title={theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'}>
        {theme === 'dark' ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
        )}
      </button>
      <div className="pm-login-box">
        <div className="pm-login-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="11" width="18" height="11" rx="0" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h1>Prompt Manager</h1>
        <p className="pm-login-sub">Wprowadź kod PIN</p>
        <div className={`pm-pin-row ${shake ? 'pm-shake' : ''}`}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={inputRefs[i]}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              onPaste={i === 0 ? handlePaste : undefined}
              className={`pm-pin-digit ${d ? 'filled' : ''} ${error ? 'error' : ''}`}
              disabled={loading}
              autoComplete="off"
            />
          ))}
        </div>
        {error && <p className="pm-pin-error">Nieprawidłowy kod</p>}
        <div className="pm-pin-dots">
          {digits.map((d, i) => (
            <span key={i} className={`pm-pin-dot ${d ? 'active' : ''}`} />
          ))}
        </div>
        <div className="pm-keypad">
          {[1,2,3,4,5,6,7,8,9,null,0,'del'].map((key, i) => (
            key === null ? <div key={i} className="pm-keypad-spacer" /> :
            key === 'del' ? (
              <button key={i} type="button" className="pm-keypad-btn pm-keypad-del" disabled={loading} onClick={() => {
                const idx = digits.findLastIndex(d => d !== '');
                if (idx >= 0) {
                  const nd = [...digits];
                  nd[idx] = '';
                  setDigits(nd);
                  setError(false);
                  inputRefs[idx].current?.focus();
                }
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 4H8l-7 8 7 8h13a2 2 0 002-2V6a2 2 0 00-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/></svg>
              </button>
            ) : (
              <button key={i} type="button" className="pm-keypad-btn" disabled={loading} onClick={() => {
                const idx = digits.findIndex(d => d === '');
                if (idx === -1) return;
                const nd = [...digits];
                nd[idx] = String(key);
                setDigits(nd);
                setError(false);
                if (idx < 3) {
                  inputRefs[idx + 1].current?.focus();
                }
                if (idx === 3) {
                  submitPin(nd.join(''));
                }
              }}>
                {key}
              </button>
            )
          ))}
        </div>
      </div>
    </div>
  );
}
