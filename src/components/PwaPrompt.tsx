import { memo, useCallback, useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'mushaf-pwa-install-dismissed';

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Tracks browser `beforeinstallprompt`, standalone install state, and live online/offline status.
 */
export function usePwaStatus() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(isStandaloneMode);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [deferredPrompt]);

  const dismissPrompt = useCallback(() => {
    setIsDismissed(true);
    try {
      window.localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors.
    }
  }, []);

  return {
    canInstall: Boolean(deferredPrompt) && !isInstalled && !isDismissed,
    isInstalled,
    isOffline,
    promptInstall,
    dismissPrompt,
  };
}

interface PwaInstallBannerProps {
  onInstall: () => void;
  onDismiss: () => void;
}

/**
 * Sleek, dismissible Bengali PWA install banner used cleanly inside PageMenuSheet.
 */
export const PwaInstallBanner = memo(function PwaInstallBanner({
  onInstall,
  onDismiss,
}: PwaInstallBannerProps) {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5"
      style={{
        backgroundColor: 'var(--color-accent-soft)',
        borderColor: 'var(--color-accent-border)',
      }}
    >
      <div className="min-w-0">
        <div
          className="text-[12px] font-bold leading-snug"
          style={{ color: 'var(--color-accent)' }}
        >
          হোম স্ক্রিনে ইনস্টল করুন
        </div>
        <div className="text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
          অফলাইনে অ্যাপের মতো দ্রুত পড়ুন
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onInstall}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold leading-none transition-opacity hover:opacity-90 active:scale-95"
          style={{
            backgroundColor: 'var(--color-cartouche-bg)',
            color: 'var(--color-cartouche-text)',
          }}
        >
          <Download className="h-3 w-3" strokeWidth={2.2} />
          <span>ইনস্টল</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="বন্ধ করুন"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-opacity hover:opacity-75"
          style={{ color: 'var(--color-text-muted)' }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
});

/**
 * Calm subtle status pill displayed only when the device is offline.
 */
export const OfflineStatusBadge = memo(function OfflineStatusBadge() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-none"
      style={{
        borderColor: 'var(--color-accent-border-soft)',
        backgroundColor: 'var(--color-surface)',
        color: 'var(--color-text-muted)',
      }}
    >
      <WifiOff className="h-2.5 w-2.5 shrink-0" strokeWidth={2} />
      <span>অফলাইন মোড</span>
    </div>
  );
});
