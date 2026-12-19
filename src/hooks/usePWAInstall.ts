import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isInAppBrowser: boolean;
}

const listeners = new Set<() => void>();

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function detectInAppBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|Twitter|Snapchat|wv\)/i.test(ua);
}

const snapshot: PWAInstallSnapshot = {
  deferredPrompt: null,
  isInstalled: detectStandalone(),
  isIOS: detectIOS(),
  isInAppBrowser: detectInAppBrowser(),
};

let initialized = false;

function notifyAll() {
  for (const listener of listeners) {
    listener();
  }
}

function initPWAListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  snapshot.isInstalled = detectStandalone();
  snapshot.isIOS = detectIOS();
  snapshot.isInAppBrowser = detectInAppBrowser();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    snapshot.deferredPrompt = e as BeforeInstallPromptEvent;
    notifyAll();
  });

  window.addEventListener('appinstalled', () => {
    snapshot.isInstalled = true;
    snapshot.deferredPrompt = null;
    notifyAll();
  });

  const displayModes = [
    '(display-mode: standalone)',
    '(display-mode: fullscreen)',
    '(display-mode: minimal-ui)',
  ];
  for (const mode of displayModes) {
    try {
      const mql = window.matchMedia(mode);
      const onChange = () => {
        snapshot.isInstalled = detectStandalone();
        notifyAll();
      };
      mql.addEventListener?.('change', onChange);
    } catch {
      // ignore unsupported media query listeners
    }
  }
}

// Capture the one-shot beforeinstallprompt event immediately on module load
initPWAListeners();

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPWAListeners();
    const bump = () => setTick((t) => t + 1);
    listeners.add(bump);
    return () => {
      listeners.delete(bump);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = snapshot.deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      snapshot.deferredPrompt = null;
      if (outcome === 'accepted') {
        snapshot.isInstalled = true;
        notifyAll();
        return true;
      }
      notifyAll();
      return false;
    } catch {
      snapshot.deferredPrompt = null;
      notifyAll();
      return false;
    }
  };

  return {
    isInstallable: Boolean(snapshot.deferredPrompt),
    isInstalled: snapshot.isInstalled,
    isIOS: snapshot.isIOS,
    isInAppBrowser: snapshot.isInAppBrowser,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
