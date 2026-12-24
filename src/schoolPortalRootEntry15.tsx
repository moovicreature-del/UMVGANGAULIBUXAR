import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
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
const UPDATE_COOLDOWN_KEY = 'umvg_last_auto_update_ts';
const UPDATE_COOLDOWN_MS = 5 * 60 * 1000;
const CURRENT_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';

function readGuard(key: string): string {
  try {
    return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeGuard(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

let hasTriggeredReloadThisSession = false;

async function clearAppCachesAndReload(nextBuildId: string) {
  if (hasTriggeredReloadThisSession) return;
  const now = Date.now();
  const lastTs = Number(readGuard(UPDATE_COOLDOWN_KEY) || '0');
  if (lastTs > 0 && now - lastTs < UPDATE_COOLDOWN_MS) {
    return;
  }

  hasTriggeredReloadThisSession = true;
  writeGuard(UPDATE_GUARD_STORAGE_KEY, nextBuildId);
  writeGuard(UPDATE_COOLDOWN_KEY, String(now));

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
    if (checking || hasTriggeredReloadThisSession || !navigator.onLine) return;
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

      // Never auto-reload twice for the same remote buildId or inside the cooldown window
      if (readGuard(UPDATE_GUARD_STORAGE_KEY) === remoteBuildId) return;
      const lastTs = Number(readGuard(UPDATE_COOLDOWN_KEY) || '0');
      if (lastTs > 0 && Date.now() - lastTs < UPDATE_COOLDOWN_MS) return;

      await clearAppCachesAndReload(remoteBuildId);
    } catch {
      // ignore offline or restricted frame errors
    } finally {
      checking = false;
    }
  };

  setTimeout(checkForUpdates, 8000);
  setInterval(checkForUpdates, 5 * 60 * 1000);
  window.addEventListener('online', checkForUpdates);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForUpdates();
    }
  });
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    if (import.meta.env.DEV) {
      // Silently remove any previously registered dev service worker that could cause reload loops
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => {
            reg.unregister().catch(() => {});
          });
        })
        .catch(() => {});
    } else {
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || hasTriggeredReloadThisSession) return;
        const now = Date.now();
        const lastTs = Number(readGuard(UPDATE_COOLDOWN_KEY) || '0');
        if (lastTs > 0 && now - lastTs < UPDATE_COOLDOWN_MS) return;
        hasTriggeredReloadThisSession = true;
        writeGuard(UPDATE_COOLDOWN_KEY, String(now));
        window.location.reload();
      });

      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((registration) => {
          registration.update().catch(() => {});
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                installing.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
          startVersionAutoUpdater(registration);
        })
        .catch(() => {
          startVersionAutoUpdater(undefined);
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
