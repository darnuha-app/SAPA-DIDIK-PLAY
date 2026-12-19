import {useEffect} from 'react';

/**
 * Locks viewport vertical scroll, overscroll bounce, and multi-touch pinch-zoom
 * while Mode Layar Mengajar (IFP) is active. Restores normal scrolling on unmount.
 */
export function useViewportLock(active: boolean): void {
  useEffect(() => {
    if (!active) {
      return;
    }

    const html = document.documentElement;
    const body = document.body;
    const viewportMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="viewport"]',
    );
    const originalViewportContent = viewportMeta?.getAttribute('content') ?? null;

    html.classList.add('ifp-viewport-locked');
    body.classList.add('ifp-viewport-locked');

    if (viewportMeta) {
      viewportMeta.setAttribute(
        'content',
        'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover',
      );
    }

    const preventMultiTouchZoom = (event: TouchEvent) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    };

    const preventWheelZoom = (event: WheelEvent) => {
      if (event.ctrlKey) {
        event.preventDefault();
      }
    };

    const preventGesture = (event: Event) => {
      event.preventDefault();
    };

    document.addEventListener('touchmove', preventMultiTouchZoom, {
      passive: false,
    });
    window.addEventListener('wheel', preventWheelZoom, {passive: false});
    document.addEventListener('gesturestart', preventGesture);

    return () => {
      html.classList.remove('ifp-viewport-locked');
      body.classList.remove('ifp-viewport-locked');
      if (viewportMeta && originalViewportContent !== null) {
        viewportMeta.setAttribute('content', originalViewportContent);
      }
      document.removeEventListener('touchmove', preventMultiTouchZoom);
      window.removeEventListener('wheel', preventWheelZoom);
      document.removeEventListener('gesturestart', preventGesture);
    };
  }, [active]);
}
