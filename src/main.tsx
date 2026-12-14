import React from 'react';
import ReactDOM from 'react-dom/client';
import 'webauthn-polyfills';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Keep app usable if browser blocks SW registration in private mode.
    });
  });
}
