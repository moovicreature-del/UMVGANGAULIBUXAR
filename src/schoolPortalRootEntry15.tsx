import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import SchoolPortalRoot from './SchoolPortalRoot15.tsx';
import './schoolPortal.css';

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    origConsoleError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

const UPDATE_GUARD_STORAGE_KEY = 'umvg_last_auto_update_build';
const CURRENT_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';

async function clearAppCachesAndReload(nextBuildId: string) {
  try {
    sessionStorage.setItem(UPDATE_GUARD_STORAGE_KEY, nextBuildId);
  } catch {
    // ignore storage errors
  }
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => {})));
    }
  } catch {
    // ignore cache cleanup errors
  }
  window.location.reload();
}

function startVersionAutoUpdater(registration?: ServiceWorkerRegistration) {
  if (typeof window === 'undefined') return;
  let checking = false;

  const checkForUpdates = async () => {
    if (checking || !navigator.onLine) return;
    checking = true;
    try {
      if (registration) {
        registration.update().catch(() => {});
      }
      if (!CURRENT_BUILD_ID) return;

      const resp = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!resp.ok) return;
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;

      const data = (await resp.json()) as { buildId?: string };
      const remoteBuildId = typeof data?.buildId === 'string' ? data.buildId.trim() : '';
      if (!remoteBuildId || remoteBuildId === CURRENT_BUILD_ID) return;

      let lastApplied = '';
      try {
        lastApplied = sessionStorage.getItem(UPDATE_GUARD_STORAGE_KEY) || '';
      } catch {
        lastApplied = '';
      }
      if (lastApplied === remoteBuildId) return;

      await clearAppCachesAndReload(remoteBuildId);
    } catch {
      // ignore offline or restricted frame errors
    } finally {
      checking = false;
    }
  };

  setTimeout(checkForUpdates, 3000);
  setInterval(checkForUpdates, 60 * 1000);
  window.addEventListener('online', checkForUpdates);
  window.addEventListener('focus', checkForUpdates);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForUpdates();
    }
  });
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    let hasReloadedForController = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hasReloadedForController || import.meta.env.DEV) return;
      hasReloadedForController = true;
      window.location.reload();
    });

    if (import.meta.env.DEV) {
      // Keep a lightweight network-first service worker active in dev/preview so PWA installability works
      navigator.serviceWorker
        .register('/dev-sw.js', { scope: '/' })
        .then((reg) => {
          reg.update().catch(() => {});
        })
        .catch(() => {});
    } else {
      const updateSW = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          startVersionAutoUpdater(registration);
        },
        onNeedRefresh() {
          updateSW(true).catch(() => {});
        },
        onRegisterError() {
          startVersionAutoUpdater(undefined);
        },
      });
    }
  } catch {
    if (!import.meta.env.DEV) {
      startVersionAutoUpdater(undefined);
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SchoolPortalRoot />
  </StrictMode>
);
