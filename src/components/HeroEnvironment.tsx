import { useEffect, useRef } from 'react';
import type { ModelId } from '../data/vehicles';
import { VEHICLE_ASSETS } from '../assets/manifest';

interface HeroEnvironmentBackdropProps {
  /** Current active model */
  modelId: ModelId;
  /** Outgoing model during a synchronized model switch crossfade (null when idle) */
  outgoingModelId: ModelId | null;
  /** Parent Hero section element used for mouse pointer parallax */
  stageRef: React.RefObject<HTMLElement | null>;
  /** Shared foreground parallax target ref (keeps single RAF loop across backdrop + sparse foreground) */
  foregroundParallaxRef: React.RefObject<HTMLDivElement | null>;
}

interface DriftSpriteSpec {
  id: string;
  startX: string;
  startY: string;
  size: number;
  durationSec: number;
  delaySec: number;
  rotateStart: number;
  opacity: number;
}

const LUMA_LEAVES: readonly DriftSpriteSpec[] = [
  { id: 'l1', startX: '10%', startY: '14%', size: 18, durationSec: 17, delaySec: -2, rotateStart: -18, opacity: 0.62 },
  { id: 'l2', startX: '24%', startY: '8%', size: 14, durationSec: 21, delaySec: -9, rotateStart: 22, opacity: 0.48 },
  { id: 'l3', startX: '84%', startY: '24%', size: 16, durationSec: 19, delaySec: -14, rotateStart: -32, opacity: 0.52 },
  { id: 'l4', startX: '6%', startY: '42%', size: 13, durationSec: 23, delaySec: -6, rotateStart: 12, opacity: 0.42 },
];

const NOVA_PETALS: readonly DriftSpriteSpec[] = [
  { id: 'p1', startX: '12%', startY: '12%', size: 13, durationSec: 16, delaySec: -1, rotateStart: 14, opacity: 0.68 },
  { id: 'p2', startX: '26%', startY: '7%', size: 10, durationSec: 20, delaySec: -7, rotateStart: -26, opacity: 0.54 },
  { id: 'p3', startX: '8%', startY: '32%', size: 11, durationSec: 18, delaySec: -12, rotateStart: 38, opacity: 0.58 },
  { id: 'p4', startX: '82%', startY: '18%', size: 10, durationSec: 22, delaySec: -4, rotateStart: -14, opacity: 0.46 },
  { id: 'p5', startX: '19%', startY: '22%', size: 9, durationSec: 24, delaySec: -15, rotateStart: 48, opacity: 0.44 },
];

function EnvironmentAtmosphere({ modelId }: { modelId: ModelId }) {
  return (
    <div className={`hero-env__atmo hero-env__atmo--${modelId}`} aria-hidden="true">
      {/* Slow continuous high-altitude cloud & daylight veil drift (25-60s cycle) */}
      <div className="hero-env__cloud-band hero-env__cloud-band--a" />
      <div className="hero-env__cloud-band hero-env__cloud-band--b" />

      {/* Model-specific mid-ground atmospheric depth */}
      {modelId === 'tera' && (
        <>
          <div className="hero-env__fog hero-env__fog--a" />
          <div className="hero-env__fog hero-env__fog--b" />
        </>
      )}

      {modelId === 'aero' && (
        <div className="hero-env__sand-haze" />
      )}

      {modelId === 'velo' && (
        <div className="hero-env__dusk-shimmer" />
      )}
    </div>
  );
}

/**
 * Tier B 2.5D Photorealistic Living Environment Layer (Hero scene only).
 * - Renders strictly behind the unified translucent silver + curved model-accent composite (z-index: 0).
 * - Mounts at most 1 active environment + 1 outgoing environment during crossfade.
 * - Single-RAF damped pointer parallax on desktop + gentle continuous ambient drift on touch devices.
 * - Automatically pauses when document is hidden or prefers-reduced-motion is enabled.
 */
export function HeroEnvironmentBackdrop({
  modelId,
  outgoingModelId,
  stageRef,
  foregroundParallaxRef,
}: HeroEnvironmentBackdropProps) {
  const plateParallaxRef = useRef<HTMLDivElement>(null);
  const atmoParallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;
    let disposed = false;
    let hasMouseInput = false;
    let lastMouseTs = 0;

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarseQuery = window.matchMedia('(pointer: coarse)');

    const applyTransforms = (x: number, y: number) => {
      if (plateParallaxRef.current) {
        plateParallaxRef.current.style.transform = `translate3d(${(x * 7).toFixed(2)}px, ${(y * 4.5).toFixed(2)}px, 0)`;
      }
      if (atmoParallaxRef.current) {
        atmoParallaxRef.current.style.transform = `translate3d(${(x * 11).toFixed(2)}px, ${(y * 6.5).toFixed(2)}px, 0)`;
      }
      if (foregroundParallaxRef.current) {
        foregroundParallaxRef.current.style.transform = `translate3d(${(x * 14).toFixed(2)}px, ${(y * 8).toFixed(2)}px, 0)`;
      }
    };

    const resetTransforms = () => {
      if (plateParallaxRef.current) plateParallaxRef.current.style.transform = '';
      if (atmoParallaxRef.current) atmoParallaxRef.current.style.transform = '';
      if (foregroundParallaxRef.current) foregroundParallaxRef.current.style.transform = '';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      hasMouseInput = true;
      lastMouseTs = performance.now();
      targetX = Math.max(-1, Math.min(1, (2 * (e.clientX - rect.left)) / rect.width - 1));
      targetY = Math.max(-1, Math.min(1, (2 * (e.clientY - rect.top)) / rect.height - 1));
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const tick = (now: number) => {
      if (disposed || document.hidden || reducedQuery.matches) {
        rafId = 0;
        return;
      }

      // On touch devices or when pointer has been idle > 4.5s, glide gently with continuous natural breeze drift
      const useAmbient = coarseQuery.matches || !hasMouseInput || now - lastMouseTs > 4500;
      const desiredX = useAmbient ? Math.sin(now * 0.00028) * 0.42 : targetX;
      const desiredY = useAmbient ? Math.cos(now * 0.00021) * 0.24 : targetY;

      curX += (desiredX - curX) * 0.055;
      curY += (desiredY - curY) * 0.055;

      applyTransforms(curX, curY);
      rafId = requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (disposed || document.hidden || reducedQuery.matches) {
        resetTransforms();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    stage.addEventListener('pointermove', onPointerMove, { passive: true });
    stage.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', syncLoop);
    reducedQuery.addEventListener('change', syncLoop);
    syncLoop();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resetTransforms();
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', syncLoop);
      reducedQuery.removeEventListener('change', syncLoop);
    };
  }, [stageRef, foregroundParallaxRef]);

  const activeEnvUrl = VEHICLE_ASSETS[modelId].env;
  const outgoingEnvUrl = outgoingModelId ? VEHICLE_ASSETS[outgoingModelId].env : null;

  return (
    <div className="hero-env" aria-hidden="true">
      {/* Outer wrapper owns JS damped parallax; inner layer owns CSS subtle overscanned wind/breath drift */}
      <div ref={plateParallaxRef} className="hero-env__parallax-layer">
        {outgoingModelId && outgoingEnvUrl && (
          <div
            key={`out-${outgoingModelId}`}
            className="hero-env__plate-wrap hero-env__plate-wrap--outgoing"
          >
            <img
              src={outgoingEnvUrl}
              alt=""
              width={1440}
              height={1080}
              className={`hero-env__img hero-env__img--${outgoingModelId}`}
              decoding="async"
            />
          </div>
        )}

        <div
          key={`in-${modelId}`}
          className={`hero-env__plate-wrap ${outgoingModelId ? 'hero-env__plate-wrap--incoming' : ''}`}
        >
          <img
            src={activeEnvUrl}
            alt=""
            width={1440}
            height={1080}
            className={`hero-env__img hero-env__img--${modelId}`}
            loading="eager"
            decoding="sync"
          />
        </div>
      </div>

      {/* Depth-separated moving clouds, valley fog, dusk shimmer, or fine low desert haze */}
      <div ref={atmoParallaxRef} className="hero-env__parallax-layer hero-env__parallax-layer--atmo">
        <EnvironmentAtmosphere modelId={modelId} />
      </div>
    </div>
  );
}

interface HeroEnvironmentForegroundProps {
  modelId: ModelId;
  parallaxRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Ultra-sparse, natural foreground wind details (z-index: 6, pointer-events: none).
 * Strictly independent from vehicle dissolve transitions and kept clear of buttons & car center.
 */
export function HeroEnvironmentForeground({
  modelId,
  parallaxRef,
}: HeroEnvironmentForegroundProps) {
  const showLeaves = modelId === 'luma';
  const showPetals = modelId === 'nova';
  const showGroundDrift = modelId === 'aero' || modelId === 'tera';

  if (!showLeaves && !showPetals && !showGroundDrift) {
    return <div ref={parallaxRef} className="hero-env-front" aria-hidden="true" />;
  }

  return (
    <div className="hero-env-front" aria-hidden="true">
      <div ref={parallaxRef} className="hero-env-front__parallax">
        {showLeaves &&
          LUMA_LEAVES.map((leaf) => (
            <span
              key={leaf.id}
              className="hero-env-front__drift hero-env-front__drift--leaf"
              style={
                {
                  left: leaf.startX,
                  top: leaf.startY,
                  width: `${leaf.size}px`,
                  height: `${Math.round(leaf.size * 0.62)}px`,
                  '--drift-dur': `${leaf.durationSec}s`,
                  '--drift-delay': `${leaf.delaySec}s`,
                  '--drift-rot': `${leaf.rotateStart}deg`,
                  '--drift-op': leaf.opacity,
                } as React.CSSProperties
              }
            >
              <svg viewBox="0 0 28 18" fill="none" aria-hidden="true">
                <path
                  d="M2 14C6.5 4.2 16.5 1.2 26.2 3.4C22.4 12.2 13.6 16.8 2 14Z"
                  fill="url(#auvrenLeafGrad)"
                />
                <path
                  d="M3.4 13.2C10.5 9.8 17.5 6.8 24.4 4.2"
                  stroke="rgba(255,255,235,0.45)"
                  strokeWidth="0.7"
                />
                <defs>
                  <linearGradient id="auvrenLeafGrad" x1="2" y1="14" x2="26" y2="3" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#6D8A38" />
                    <stop offset="0.58" stopColor="#94AF44" />
                    <stop offset="1" stopColor="#C4D460" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
          ))}

        {showPetals &&
          NOVA_PETALS.map((petal) => (
            <span
              key={petal.id}
              className="hero-env-front__drift hero-env-front__drift--petal"
              style={
                {
                  left: petal.startX,
                  top: petal.startY,
                  width: `${petal.size}px`,
                  height: `${Math.round(petal.size * 0.85)}px`,
                  '--drift-dur': `${petal.durationSec}s`,
                  '--drift-delay': `${petal.delaySec}s`,
                  '--drift-rot': `${petal.rotateStart}deg`,
                  '--drift-op': petal.opacity,
                } as React.CSSProperties
              }
            >
              <svg viewBox="0 0 20 17" fill="none" aria-hidden="true">
                <path
                  d="M10 15.8C4.4 14.4 1.2 9.8 2.2 5.4C3.2 1.4 7.8 0.8 10 3.6C12.2 0.8 16.8 1.4 17.8 5.4C18.8 9.8 15.6 14.4 10 15.8Z"
                  fill="url(#auvrenPetalGrad)"
                />
                <defs>
                  <linearGradient id="auvrenPetalGrad" x1="3" y1="2" x2="17" y2="15" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFF7FA" />
                    <stop offset="0.6" stopColor="#F5D7E4" />
                    <stop offset="1" stopColor="#E4B8CD" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
          ))}

        {modelId === 'aero' && <div className="hero-env-front__sand-veil" />}
        {modelId === 'tera' && <div className="hero-env-front__mist-veil" />}
      </div>
    </div>
  );
}
