import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import 'webauthn-polyfills';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { isPublicWarehouseRoute } from './lib/publicWarehouseEngine';
import './index.css';

const LazyPrivateApp = lazy(() => import('./App'));
const LazyPublicWarehousePortal = lazy(() =>
  import('./components/PublicWarehousePortal').then((mod) => ({
    default: mod.PublicWarehousePortal,
  }))
);

const isPublicPortal = isPublicWarehouseRoute(window.location.pathname);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <Suspense
        fallback={
          <div
            style={{
              minBlockSize: '100dvh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              fontSize: '0.9rem',
              fontWeight: 680,
            }}
            role="status"
            aria-live="polite"
          >
            {isPublicPortal ? 'Memuat Portal Jadwal WH...' : 'Memuat Ditya Hub...'}
          </div>
        }
      >
        {isPublicPortal ? <LazyPublicWarehousePortal /> : <LazyPrivateApp />}
      </Suspense>
    </AppErrorBoundary>
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Keep app usable if browser blocks SW registration in private mode.
    });
  });
}
