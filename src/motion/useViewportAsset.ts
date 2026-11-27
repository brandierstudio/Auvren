import { useEffect, useRef, useState } from 'react';
import { isImageDecoded, markImageDecoded } from '../assets/manifest';

interface UseViewportAssetOptions {
  /** Load immediately without waiting for IntersectionObserver (e.g. above-the-fold Hero or transition overlay). */
  eager?: boolean;
  /** IntersectionObserver rootMargin for smooth pre-viewport triggering. */
  rootMargin?: string;
  /** Intersection threshold before triggering high-res load. */
  threshold?: number;
}

/**
 * Triggers high-resolution vehicle asset loading only when the target element
 * enters (or approaches) the viewport via IntersectionObserver.
 */
export function useViewportAsset(
  src: string,
  options: UseViewportAssetOptions = {},
) {
  const { eager = false, rootMargin = '140px 0px', threshold = 0.01 } = options;
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [shouldLoad, setShouldLoad] = useState<boolean>(
    () => eager || isImageDecoded(src) || typeof IntersectionObserver === 'undefined',
  );
  const [loaded, setLoaded] = useState<boolean>(() => isImageDecoded(src));

  // Reset loaded state cleanly if src swaps to an uncached asset
  useEffect(() => {
    const alreadyDecoded = isImageDecoded(src);
    setLoaded(alreadyDecoded);
    if (eager || alreadyDecoded || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
    } else {
      setShouldLoad(false);
    }
  }, [src, eager]);

  useEffect(() => {
    if (shouldLoad) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setShouldLoad(true);
            observer.disconnect();
            break;
          }
        }
      },
      { root: null, rootMargin, threshold },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoad, src, rootMargin, threshold]);

  const markLoaded = () => {
    markImageDecoded(src);
    setLoaded(true);
  };

  return {
    containerRef,
    activeSrc: shouldLoad ? src : undefined,
    shouldLoad,
    loaded,
    markLoaded,
  };
}
