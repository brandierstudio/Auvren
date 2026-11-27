import { useEffect, useState } from 'react';
import type { ModelId } from '../data/vehicles';
import { useViewportAsset } from '../motion/useViewportAsset';

interface VehicleImageProps {
  src: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  decoding?: 'sync' | 'async' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  draggable?: boolean;
  /** When true (default), defers high-res image request until element intersects the viewport. */
  observeViewport?: boolean;
  /** Optional vehicle ID to bind its calibrated GPU SVG studio clearcoat material shader. */
  materialModelId?: ModelId;
}

/**
 * Resilient vehicle photograph renderer with IntersectionObserver-triggered
 * high-resolution loading, smooth decode reveal, and manual retry fallback.
 */
export function VehicleImage({
  src,
  alt,
  className,
  width,
  height,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority = 'auto',
  draggable = false,
  observeViewport = true,
  materialModelId,
}: VehicleImageProps) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const isEager = !observeViewport || loading === 'eager';
  const { containerRef, activeSrc, loaded, markLoaded } = useViewportAsset(src, {
    eager: isEager,
    rootMargin: '160px 0px',
    threshold: 0.01,
  });

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div className="vehicle-fallback" role="img" aria-label={alt}>
        <span>Unable to display {alt}.</span>
        <button
          type="button"
          className="stage__error-btn"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Retry image
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="vehicle-img-shell"
      data-asset-loaded={loaded ? 'true' : 'false'}
    >
      {activeSrc ? (
        <img
          key={`${activeSrc}-${attempt}`}
          src={activeSrc}
          alt={alt}
          width={width}
          height={height}
          className={`${className ?? ''} vehicle-img-fade ${loaded ? 'vehicle-img-fade--ready' : ''}`.trim()}
          style={
            materialModelId
              ? { filter: `url(#auvren-mat-${materialModelId})` }
              : undefined
          }
          loading={loading}
          decoding={decoding}
          fetchPriority={fetchPriority}
          draggable={draggable}
          referrerPolicy="no-referrer"
          onLoad={markLoaded}
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="vehicle-img-placeholder"
          aria-hidden="true"
          style={
            width && height
              ? { aspectRatio: `${width} / ${height}` }
              : undefined
          }
        />
      )}
    </div>
  );
}
