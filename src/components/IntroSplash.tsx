import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion/controller';

interface IntroSplashProps {
  onComplete: () => void;
}

interface FlyVector {
  dx: number;
  dy: number;
  scale: number;
}

/**
 * Pure black-theme opening logo animation:
 * - Zero text, zero card/box, zero background panel — ONLY the large AUVREN geometric emblem.
 * 1. Crisp geometric vector stroke reveal in pure black space
 * 2. Metallic specular shine sweep across the strokes themselves
 * 3. Silky flight & scale-down directly into the real top-left navigation logo position
 */
export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [phase, setPhase] = useState<'draw' | 'shine' | 'fly' | 'done'>(() =>
    prefersReducedMotion() ? 'done' : 'draw',
  );
  const [flyVector, setFlyVector] = useState<FlyVector | null>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      onComplete();
      return;
    }

    const tShine = window.setTimeout(() => {
      setPhase('shine');
    }, 680);

    const tFly = window.setTimeout(() => {
      const logoEl = logoRef.current;
      const targetEl = document.querySelector<HTMLElement>('[data-brand-logo-mark]');

      if (logoEl && targetEl) {
        const from = logoEl.getBoundingClientRect();
        const to = targetEl.getBoundingClientRect();
        if (from.width > 0 && to.width > 0) {
          const fromCx = from.left + from.width / 2;
          const fromCy = from.top + from.height / 2;
          const toCx = to.left + to.width / 2;
          const toCy = to.top + to.height / 2;

          setFlyVector({
            dx: toCx - fromCx,
            dy: toCy - fromCy,
            scale: to.width / from.width,
          });
        }
      }
      setPhase('fly');
    }, 1480);

    const tDone = window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 2360);

    return () => {
      window.clearTimeout(tShine);
      window.clearTimeout(tFly);
      window.clearTimeout(tDone);
    };
  }, [onComplete]);

  if (phase === 'done') return null;

  const isFlying = phase === 'fly';
  const flyStyle: React.CSSProperties =
    isFlying && flyVector
      ? {
          transform: `translate3d(${flyVector.dx.toFixed(1)}px, ${flyVector.dy.toFixed(1)}px, 0) scale(${flyVector.scale.toFixed(4)})`,
        }
      : {
          transform: 'translate3d(0px, 0px, 0) scale(1)',
        };

  return (
    <div
      className={`intro-splash intro-splash--${phase}`}
      role="presentation"
      aria-label="AUVREN emblem reveal"
    >
      {/* Pure pitch-black backdrop dissolves gracefully as the logo flies into the nav bar */}
      <div className="intro-splash__backdrop" aria-hidden="true" />

      {/* Large pure AUVREN mark — no box, no card, no text */}
      <div
        ref={logoRef}
        className="intro-splash__logo"
        style={flyStyle}
      >
        <svg
          className="intro-splash__svg"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            {/* Base brushed satin chrome stroke */}
            <linearGradient id="auvren-base-metal" x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#D8DEE8" />
              <stop offset="100%" stopColor="#9FA7B5" />
            </linearGradient>

            {/* Moving specular metallic glint constrained strictly to the emblem strokes */}
            <linearGradient
              id="auvren-specular-sweep"
              gradientUnits="userSpaceOnUse"
              x1="-90"
              y1="0"
              x2="30"
              y2="120"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="38%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="62%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              {phase !== 'draw' && (
                <>
                  <animate
                    attributeName="x1"
                    from="-100"
                    to="160"
                    dur="780ms"
                    fill="freeze"
                    calcMode="spline"
                    keyTimes="0;1"
                    keySplines="0.22 0.78 0.22 1"
                  />
                  <animate
                    attributeName="x2"
                    from="20"
                    to="280"
                    dur="780ms"
                    fill="freeze"
                    calcMode="spline"
                    keyTimes="0;1"
                    keySplines="0.22 0.78 0.22 1"
                  />
                </>
              )}
            </linearGradient>

          </defs>

          {/* Base precision geometric strokes */}
          <path
            className="intro-splash__stroke intro-splash__stroke--outer"
            d="M21 92 60 22 99 92"
            stroke="url(#auvren-base-metal)"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="intro-splash__stroke intro-splash__stroke--bridge"
            d="M36 68h48"
            stroke="url(#auvren-base-metal)"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="intro-splash__stroke intro-splash__stroke--peak"
            d="M47 92l13-22 13 22"
            stroke="url(#auvren-base-metal)"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Pure specular metallic glint sweep directly on the strokes */}
          {phase !== 'draw' && (
            <g>
              <path
                d="M21 92 60 22 99 92"
                stroke="url(#auvren-specular-sweep)"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M36 68h48"
                stroke="url(#auvren-specular-sweep)"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M47 92l13-22 13 22"
                stroke="url(#auvren-specular-sweep)"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
