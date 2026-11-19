import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/fraunces/latin-400.css';
import '@fontsource/fraunces/latin-600.css';
import App from './App';
import './index.css';

// Register Service Worker for PWA capabilities
if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((registration) => {
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state !== 'installed' || !navigator.serviceWorker.controller) {
            return;
          }
          const tag = document.activeElement?.tagName;
          const midEdit = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
          if (midEdit) {
            const reload = window.confirm('A new version of AmalLink is ready. Reload now?');
            if (reload) window.location.reload();
          } else {
            window.location.reload();
          }
        });
      });
    }).catch((err) => {
      console.warn('SW registration skipped:', err);
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

