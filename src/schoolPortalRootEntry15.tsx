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

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          const scriptUrl =
            reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
          if (scriptUrl.includes('dev-sw')) {
            reg.unregister().catch(() => {});
          }
        }
      })
      .catch(() => {});
  } else {
    try {
      registerSW({
        immediate: true,
        onRegisterError() {
          // Ignore SW registration error in restricted preview frames
        },
      });
    } catch {
      // ignore SW registration failure in restricted environments
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SchoolPortalRoot />
  </StrictMode>
);
