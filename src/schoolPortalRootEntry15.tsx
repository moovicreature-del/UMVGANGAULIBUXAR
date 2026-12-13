import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import SchoolPortalRoot from './SchoolPortalRoot15.tsx';
import './schoolPortal.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SchoolPortalRoot />
  </StrictMode>
);
