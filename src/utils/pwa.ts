import { useCallback, useEffect, useRef, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const CONNECTIVITY_EVENT_NAME = 'arabic-quizzes-connectivity-changed';

let verifiedOnlineSnapshot =
  typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
    ? navigator.onLine
    : true;

export function getVerifiedOnlineSnapshot(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  return verifiedOnlineSnapshot;
}

function setVerifiedOnlineSnapshot(next: boolean): void {
  const prev = verifiedOnlineSnapshot;
  verifiedOnlineSnapshot = next;
  if (prev !== next && typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(CONNECTIVITY_EVENT_NAME, { detail: { isOnline: next } })
      );
    } catch {
      // Ignore dispatch error
    }
  }
}

/**
 * Verifies real internet/host reachability on the same origin without blocking gameplay
 * or calling any external API.
 */
export async function verifyRealConnectivity(timeoutMs = 3500): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setVerifiedOnlineSnapshot(false);
    return false;
  }
  if (typeof fetch !== 'function' || typeof AbortController === 'undefined') {
    const fallback = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setVerifiedOnlineSnapshot(fallback);
    return fallback;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`/manifest.webmanifest?ping=${Date.now()}`, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    const reachable = res.ok;
    setVerifiedOnlineSnapshot(reachable);
    return reachable;
  } catch {
    setVerifiedOnlineSnapshot(false);
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));
    setIsAndroid(/android/.test(ua));
    setIsInAppBrowser(/fban|fbav|fb_iab|messenger|instagram/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    isInAppBrowser,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() => getVerifiedOnlineSnapshot());

  useEffect(() => {
    const sync = () => setIsOnline(getVerifiedOnlineSnapshot());
    const handleOffline = () => {
      setVerifiedOnlineSnapshot(false);
      setIsOnline(false);
    };
    const handleOnline = () => {
      void verifyRealConnectivity().then(setIsOnline);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(CONNECTIVITY_EVENT_NAME, sync);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(CONNECTIVITY_EVENT_NAME, sync);
    };
  }, []);

  return isOnline;
}

export function useConnectivityMonitor() {
  const [isOnline, setIsOnline] = useState<boolean>(() => getVerifiedOnlineSnapshot());
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [justReconnected, setJustReconnected] = useState(false);
  const wasOfflineRef = useRef<boolean>(!getVerifiedOnlineSnapshot());
  const reconnectTimerRef = useRef<number | null>(null);

  const checkNow = useCallback(async () => {
    setIsChecking(true);
    const reachable = await verifyRealConnectivity();
    setIsChecking(false);
    setLastCheckedAt(Date.now());
    setIsOnline(reachable);

    if (reachable && wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setJustReconnected(true);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      reconnectTimerRef.current = window.setTimeout(() => {
        setJustReconnected(false);
      }, 5000);
    } else if (!reachable) {
      wasOfflineRef.current = true;
      setJustReconnected(false);
    }
    return reachable;
  }, []);

  useEffect(() => {
    // Non-blocking background verification on mount
    void checkNow();

    const onOffline = () => {
      wasOfflineRef.current = true;
      setJustReconnected(false);
      setVerifiedOnlineSnapshot(false);
      setIsOnline(false);
      setLastCheckedAt(Date.now());
    };

    const onOnline = () => {
      void checkNow();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkNow();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
    };
  }, [checkNow]);

  return {
    isOnline,
    isChecking,
    lastCheckedAt,
    justReconnected,
    checkNow,
  };
}

export function useServiceWorkerCacheStatus(): {
  swSupported: boolean;
  isCachedReady: boolean;
  cachedFileCount: number;
  updateAvailable: boolean;
  applyUpdate: () => void;
} {
  const [swSupported] = useState(
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator
  );
  const [isCachedReady, setIsCachedReady] = useState(false);
  const [cachedFileCount, setCachedFileCount] = useState(0);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!swSupported) return;

    let mounted = true;
    const queryCacheCount = (worker: ServiceWorker | null) => {
      if (!worker || typeof MessageChannel === 'undefined') return;
      try {
        const channel = new MessageChannel();
        channel.port1.onmessage = (ev) => {
          if (!mounted) return;
          if (typeof ev.data?.cachedCount === 'number') {
            setCachedFileCount(ev.data.cachedCount);
          }
        };
        worker.postMessage({ type: 'GET_CACHE_STATUS' }, [channel.port2]);
      } catch {
        // Ignore
      }
    };

    const checkController = () => {
      if (!mounted) return;
      if (navigator.serviceWorker.controller) {
        setIsCachedReady(true);
        queryCacheCount(navigator.serviceWorker.controller);
      }
    };
    checkController();

    navigator.serviceWorker.ready
      .then((reg) => {
        if (!mounted) return;
        if (reg.active) {
          setIsCachedReady(true);
          queryCacheCount(reg.active);
        }
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed') {
              if (navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
              } else {
                setIsCachedReady(true);
                queryCacheCount(installing);
              }
            }
          });
        });
      })
      .catch(() => {
        // Service worker unavailable
      });

    const onControllerChange = () => {
      setIsCachedReady(true);
      queryCacheCount(navigator.serviceWorker.controller);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [swSupported]);

  const applyUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  };

  return {
    swSupported,
    isCachedReady,
    cachedFileCount,
    updateAvailable: Boolean(waitingWorker),
    applyUpdate,
  };
}
