import { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import {
  SCHEMATIC_ROUTES,
  estimateDemoChargeStops,
  type Vehicle,
} from '../data/vehicles';
import type { VehicleAssets } from '../assets/manifest';
import { VehicleImage } from '../components/VehicleImage';
import { prefersReducedMotion } from '../motion/controller';
import { flipFrames, MOTION_EASE_ARRIVAL } from '../motion/sceneMotion';
import { soundEngine } from '../audio/soundEngine';

type DriveMode = 'eco' | 'balanced' | 'dynamic';

const DRIVE_MODES: readonly {
  id: DriveMode;
  label: string;
  multiplier: number;
  efficiencyDelta: number;
}[] = [
  { id: 'eco', label: 'Eco', multiplier: 1.07, efficiencyDelta: -1.4 },
  { id: 'balanced', label: 'Balanced', multiplier: 1.0, efficiencyDelta: 0 },
  { id: 'dynamic', label: 'Dynamic', multiplier: 0.89, efficiencyDelta: 2.3 },
];

interface RangeSceneProps {
  vehicle: Vehicle;
  assets: VehicleAssets;
  routeIndex: number;
  incomingFromRect?: DOMRect | null;
  onSelectRoute: (index: number) => void;
  onNextBattery: () => void;
  onRegisterCarRef?: (el: HTMLElement | null) => void;
}

export function RangeScene({
  vehicle,
  assets,
  routeIndex,
  incomingFromRect,
  onSelectRoute,
  onNextBattery,
  onRegisterCarRef,
}: RangeSceneProps) {
  const carMotionRef = useRef<HTMLDivElement>(null);
  const routePathRef = useRef<SVGPathElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [driveMode, setDriveMode] = useState<DriveMode>('balanced');

  const modeCfg =
    DRIVE_MODES.find((m) => m.id === driveMode) ?? DRIVE_MODES[1];
  const minRange = Math.round(vehicle.range[0] * modeCfg.multiplier);
  const maxRange = Math.round(vehicle.range[1] * modeCfg.multiplier);
  const baseEfficiency =
    vehicle.id === 'nova'
      ? 14.2
      : vehicle.id === 'aero'
        ? 15.1
        : vehicle.id === 'velo'
          ? 16.8
          : vehicle.id === 'luma'
            ? 17.4
            : 18.2;
  const estEfficiency = (baseEfficiency + modeCfg.efficiencyDelta).toFixed(1);

  const activeRoute = SCHEMATIC_ROUTES[routeIndex] ?? SCHEMATIC_ROUTES[0];
  const activeChargeStops = estimateDemoChargeStops(activeRoute.km, minRange);

  useEffect(() => {
    onRegisterCarRef?.(carMotionRef.current);
    return () => onRegisterCarRef?.(null);
  }, [onRegisterCarRef]);

  // Shared-car FLIP transfer from Hero -> Range
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const anims: Animation[] = [];

    const carEl = carMotionRef.current;
    if (carEl && incomingFromRect) {
      const toRect = carEl.getBoundingClientRect();
      if (toRect.width > 0) {
        anims.push(
          carEl.animate(flipFrames(incomingFromRect, toRect), {
            duration: 940,
            easing: MOTION_EASE_ARRIVAL,
          }),
        );
      }
    }

    const contentEl = contentRef.current;
    if (contentEl) {
      anims.push(
        contentEl.animate(
          [
            { opacity: 0, transform: 'translate3d(20px, 0, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 640, delay: 90, easing: MOTION_EASE_ARRIVAL, fill: 'backwards' },
        ),
      );
    }

    return () => {
      anims.forEach((a) => a.cancel());
    };
  }, [vehicle.id, incomingFromRect]);

  // Animate active SVG route stroke draw once per route selection + cartographic audio cue
  useEffect(() => {
    const pathEl = routePathRef.current;
    soundEngine.playRouteDraw(activeChargeStops);

    if (!pathEl || prefersReducedMotion()) return;

    const length = pathEl.getTotalLength();
    const anim = pathEl.animate(
      [
        { strokeDasharray: `${length} ${length}`, strokeDashoffset: length },
        { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 },
      ],
      {
        duration: 900,
        easing: MOTION_EASE_ARRIVAL,
      },
    );

    return () => anim.cancel();
  }, [activeRoute.id, vehicle.id, activeChargeStops]);

  return (
    <section
      className="scene scene-range"
      aria-label={`AUVREN ${vehicle.name} electric range and illustrative routes`}
    >
      {/* Curved cool blue-grey left wedge matching Reference Frames 04 & 05 */}
      <svg
        className="range__wedge"
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="var(--floor)"
          opacity="0.88"
          d="M0 0 C88 265 112 458 242 600 H0 Z"
        />
      </svg>

      {/* Shared vehicle asset positioned partially cropped on left edge */}
      <div className="range__car-slot" aria-hidden="true">
        <div ref={carMotionRef} className="range__car-motion">
          <div className="range__car-shadow" />
          <VehicleImage
            src={assets.hero}
            alt=""
            width={1360}
            height={720}
            className="range__car-img"
            loading={incomingFromRect ? 'eager' : 'lazy'}
            observeViewport={!incomingFromRect}
            materialModelId={vehicle.id}
          />
        </div>
      </div>

      <div ref={contentRef} className="range__layout">
        {/* Uncropped full-vehicle preview for mobile portrait viewports */}
        <div className="range__mobile-car" aria-hidden="true">
          <div className="range__mobile-car-shadow" />
          <VehicleImage
            src={assets.hero}
            alt=""
            width={1360}
            height={720}
            className="range__car-img"
            loading="lazy"
            observeViewport
            materialModelId={vehicle.id}
          />
        </div>

        {/* Left-center range metric, realistic drive mode selector & CTA */}
        <div className="range__info">
          <h2 className="range__eyebrow">Electric range</h2>
          <p className="range__metric tabular-nums">
            {minRange}–{maxRange}
          </p>
          <p className="range__unit tabular-nums">
            km · concept estimate · ~{estEfficiency} kWh/100 km
          </p>

          <div
            className="range__modes"
            role="group"
            aria-label="Illustrative drive profile"
          >
            {DRIVE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`range__mode-btn ${driveMode === m.id ? 'range__mode-btn--active' : ''}`}
                aria-pressed={driveMode === m.id}
                onClick={() => {
                  setDriveMode(m.id);
                  soundEngine.playNavTick();
                  soundEngine.playRangeWindGust(
                    'forward',
                    m.id === 'dynamic' ? 0.65 : m.id === 'balanced' ? 0.45 : 0.3,
                  );
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <p className="range__copy">{vehicle.rangeCopy}</p>
          <button type="button" className="range__cta" onClick={onNextBattery}>
            Battery &amp; power
          </button>
        </div>

        {/* Right schematic geography network + route cards */}
        <div className="range__map-col">
          <div className="range__svg-wrap">
            <svg
              viewBox="0 0 500 365"
              className="range__svg"
              role="img"
              aria-label={`${activeRoute.name}, ${activeRoute.km} kilometers illustrative schematic route with ${
                activeChargeStops === 0
                  ? 'no charging stop required'
                  : `${activeChargeStops} illustrative charging stop${activeChargeStops > 1 ? 's' : ''}`
              }`}
            >
              {/* Original faint schematic contour & arterial network (no external map tiles) */}
              <g
                fill="none"
                stroke="#D9DDE3"
                strokeWidth="1"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 72 Q128 34 252 64 T488 46" />
                <path d="M18 148 Q160 118 290 154 T492 132" />
                <path d="M8 228 Q145 198 282 238 T490 218" />
                <path d="M24 316 Q178 286 330 326 T486 302" />
                <path d="M72 14 Q96 140 68 352" />
                <path d="M174 10 Q154 176 196 355" />
                <path d="M294 12 Q326 178 284 356" />
                <path d="M406 16 Q388 188 424 352" />
                {/* Subtle secondary geographic grid lines */}
                <path strokeDasharray="3 6" d="M42 26 L458 338" opacity="0.55" />
                <path strokeDasharray="3 6" d="M446 28 L66 332" opacity="0.55" />
              </g>

              {/* Soft secondary ghost preview of inactive routes */}
              <g fill="none" stroke="#E4E7EC" strokeWidth="1.8" aria-hidden="true">
                {SCHEMATIC_ROUTES.map((route, idx) =>
                  idx === routeIndex ? null : (
                    <path key={route.id} d={route.path} strokeLinecap="round" />
                  ),
                )}
              </g>

              {/* Active illustrative route stroke */}
              <path
                ref={routePathRef}
                key={`${activeRoute.id}-${vehicle.id}`}
                d={activeRoute.path}
                fill="none"
                stroke="var(--route-ink)"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Named fictional stops */}
              {activeRoute.stops.map((stop, idx) => {
                const showChargeNode = stop.isCharge && activeChargeStops > 0;
                return (
                  <g key={stop.name}>
                    {showChargeNode ? (
                      <>
                        <circle
                          cx={stop.x}
                          cy={stop.y}
                          r="12"
                          fill="var(--accent)"
                          stroke="var(--route-ink)"
                          strokeWidth="1.5"
                        />
                        <path
                          d={`M${stop.x + 1} ${stop.y - 6} L${stop.x - 4} ${stop.y + 1} H${stop.x} L${stop.x - 1} ${stop.y + 6} L${stop.x + 4} ${stop.y - 1} H${stop.x} Z`}
                          fill="var(--accent-ink)"
                        />
                      </>
                    ) : (
                      <>
                        <circle
                          cx={stop.x}
                          cy={stop.y}
                          r="6.5"
                          fill="#FCFCF8"
                          stroke="var(--route-ink)"
                          strokeWidth="3"
                        />
                        {idx === 0 && (
                          <circle cx={stop.x} cy={stop.y} r="2.2" fill="var(--route-ink)" />
                        )}
                      </>
                    )}

                    <text
                      x={stop.x + stop.labelDx}
                      y={stop.y + stop.labelDy}
                      textAnchor={stop.anchor ?? 'start'}
                      fill="#191B20"
                      fontSize="10.5"
                      fontWeight="600"
                      letterSpacing="0.16em"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {stop.name}
                    </text>
                    {showChargeNode && (
                      <text
                        x={stop.x + stop.labelDx}
                        y={stop.y + stop.labelDy + 13}
                        textAnchor={stop.anchor ?? 'start'}
                        fill="#5A6270"
                        fontSize="9.5"
                        fontWeight="500"
                      >
                        {activeChargeStops} demo stop{activeChargeStops > 1 ? 's' : ''}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive route selection cards */}
          <div className="range__cards" role="group" aria-label="Select illustrative route">
            {SCHEMATIC_ROUTES.map((route, idx) => {
              const isSelected = idx === routeIndex;
              const stops = estimateDemoChargeStops(route.km, minRange);
              return (
                <button
                  key={route.id}
                  type="button"
                  className={`route-card ${isSelected ? 'route-card--active' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    soundEngine.playNavTick();
                    onSelectRoute(idx);
                  }}
                >
                  <div className="route-card__km">
                    <span className="route-card__num tabular-nums">{route.km}</span>
                    <span className="route-card__unit">km</span>
                    <span className="route-card__stops">
                      {stops === 0 ? 'Direct' : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                          <Zap size={10} aria-hidden="true" />
                          {stops} stop{stops > 1 ? 's' : ''}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="route-card__body">
                    <span className="route-card__name">{route.name}</span>
                    <span className="route-card__cities">{route.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="sr-only" aria-live="polite">
            {activeRoute.name} selected: {activeRoute.km} km illustrative route for AUVREN{' '}
            {vehicle.name},{' '}
            {activeChargeStops === 0
              ? 'within lower concept range without a stop.'
              : `estimated ${activeChargeStops} illustrative charging stop${activeChargeStops > 1 ? 's' : ''}.`}
          </div>
        </div>
      </div>
    </section>
  );
}
