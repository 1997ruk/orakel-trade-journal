import { useCallback, useEffect, useState } from 'react';

/** A phone, held upright or sideways. */
export const isPhone = () => window.matchMedia('(max-width: 767px), (max-height: 500px)').matches;

/**
 * Full screen for one part of the page. The part itself covers the window with CSS (use
 * `isFullscreen`), and the browser hides its own bars where it can: iPhones cannot.
 *
 * It is the whole page that goes full screen, not the element: menus open at the end of the
 * page, and would stay invisible behind a full-screen element.
 */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const enter = useCallback(async () => {
    setIsFullscreen(true);
    try {
      await document.documentElement.requestFullscreen?.();
      // A chart needs width: turn phones sideways. Only possible in full screen, on Android.
      const { orientation } = screen as { orientation?: ScreenOrientation & { lock?: (to: string) => Promise<void> } };
      if (isPhone()) await orientation?.lock?.('landscape');
    } catch { /* not supported or refused: covering the window is enough */ }
  }, []);

  const exit = useCallback(() => {
    setIsFullscreen(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    // Left with the browser's own controls: Escape, the back gesture...
    const onChange = () => { if (!document.fullscreenElement) setIsFullscreen(false); };
    // An open menu closes on Escape first, and marks the event as handled
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) exit(); };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, exit]);

  // The part is gone, for instance because another tab was opened
  useEffect(() => () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  return { isFullscreen, enter, exit };
}
