import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CHECK_INTERVAL_MS = 60_000;
const RELOAD_FALLBACK_MS = 1500;

/** Reloading now would lose what the user is typing. */
const isBusy = () => document.querySelector('form, [role="dialog"], [role="alertdialog"]') !== null;

/**
 * Installs new versions of the app: when the user accepts, or by itself once the app is in
 * the background with nothing being typed.
 */
export default function UpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);
  const [updating, setUpdating] = useState(false);
  const requested = useRef(false);

  const applyUpdate = useCallback(async () => {
    requested.current = true;
    setUpdating(true);
    const reg = await navigator.serviceWorker.getRegistration();
    // The new version takes over, then the controllerchange listener below reloads the page
    reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(() => window.location.reload(), RELOAD_FALLBACK_MS);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    let registration: ServiceWorkerRegistration | undefined;
    let active = true;
    let hadController = serviceWorker.controller !== null;

    const announce = () => {
      // Without a controller this is the first visit: there is nothing to update
      if (active && registration?.waiting && serviceWorker.controller) setShowUpdate(true);
    };
    const followInstall = () => registration?.installing?.addEventListener('statechange', announce);

    const onControllerChange = () => {
      if (requested.current) window.location.reload();
      else if (hadController) setShowUpdate(true); // installed from another tab
      hadController = true;
    };

    const onVisibilityChange = () => {
      if (document.hidden && registration?.waiting && serviceWorker.controller && !isBusy()) void applyUpdate();
    };

    serviceWorker.ready.then(reg => {
      if (!active) return;
      registration = reg;
      announce();
      followInstall();
      reg.addEventListener('updatefound', followInstall);
    });
    serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const interval = setInterval(() => {
      registration?.update().catch(() => {}); // offline: next time
    }, CHECK_INTERVAL_MS);

    return () => {
      active = false;
      registration?.removeEventListener('updatefound', followInstall);
      serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearInterval(interval);
    };
  }, [applyUpdate]);

  if (!showUpdate) return null;

  return (
    <div className="fixed top-4 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-primary/30 bg-card p-4 shadow-2xl md:left-auto md:right-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/20">
          <RefreshCw className={`h-5 w-5 text-primary ${updating ? 'animate-spin' : ''}`} />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-foreground">Nouvelle version disponible</p>
          <p className="text-sm text-muted-foreground">
            Mettez à jour pour profiter des dernières améliorations
          </p>
        </div>
        <button aria-label="Plus tard" onClick={() => setShowUpdate(false)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <Button onClick={applyUpdate} className="mt-3 w-full" size="sm" disabled={updating}>
        <RefreshCw className={`mr-2 h-4 w-4 ${updating ? 'animate-spin' : ''}`} />
        {updating ? 'Mise à jour...' : 'Mettre à jour'}
      </Button>
    </div>
  );
}
