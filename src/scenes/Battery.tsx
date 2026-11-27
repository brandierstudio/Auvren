import { useRef } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import type { Vehicle } from '../data/vehicles';
import type { VehicleAssets } from '../assets/manifest';
import { VehicleImage } from '../components/VehicleImage';
import {
  computeIllustrativeChargeKW,
  useCharge,
} from '../motion/useCharge';

interface BatterySceneProps {
  vehicle: Vehicle;
  assets: VehicleAssets;
  isActive: boolean;
  onRevealBody: (triggerEl: HTMLElement | null) => void;
}

const PEAK_CHARGE_KW: Record<Vehicle['id'], number> = {
  luma: 215,
  velo: 265,
  tera: 225,
  nova: 135,
  aero: 245,
};

export function BatteryScene({
  vehicle,
  assets,
  isActive,
  onRevealBody,
}: BatterySceneProps) {
  const hotspotRef = useRef<HTMLButtonElement>(null);
  const charge = useCharge(vehicle.id, isActive);

  const simulatedMinutes = Math.round(charge.progress * vehicle.chargeMinutes);
  const peakChargeKW = PEAK_CHARGE_KW[vehicle.id];
  const liveChargeKW = charge.running
    ? computeIllustrativeChargeKW(charge.progress, peakChargeKW)
    : charge.completed
      ? Math.round(peakChargeKW * 0.46)
      : 0;

  // Visual fill scales smoothly from 10% (0.12) to 80% (0.84) inside the battery capsule
  const fillFraction = 0.12 + 0.72 * charge.progress;

  return (
    <section
      className="scene scene-battery"
      aria-label={`AUVREN ${vehicle.name} battery and charging concept simulation`}
    >
      {/* Broad downward white bowl curve against the cool blue-grey floor (Reference Frame 06/07) */}
      <svg
        className="battery__bowl"
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="var(--paper)"
          d="M0 0 H1000 V392 C690 648 310 628 0 336 Z"
        />
      </svg>

      <div className="battery__layout">
        {/* Left column: model concept description */}
        <div className="battery__copy-col">
          <h2 className="battery__heading">{vehicle.batteryHeadline}</h2>
          <p className="battery__desc">{vehicle.batteryBody}</p>
        </div>

        {/* Center column: battery gauge + motor power headline + simulation button */}
        <div className="battery__center-col">
          <div className="battery__gauge-row">
            <div className="battery__stat">
              <span className="battery__stat-val tabular-nums">{charge.percent}%</span>
              <span className="battery__stat-label">charge</span>
            </div>

            <div
              className={`battery__cell ${charge.running ? 'battery__cell--charging' : ''}`}
              role="progressbar"
              tabIndex={0}
              aria-label={`AUVREN ${vehicle.name} illustrative charge simulation — activate to ${charge.completed ? 'replay' : 'start'} charging`}
              aria-valuemin={10}
              aria-valuemax={80}
              aria-valuenow={charge.percent}
              aria-valuetext={`${charge.percent} percent, ${simulatedMinutes} simulated minutes`}
              title={charge.running ? 'Charging in progress…' : 'Click to simulate charging'}
              onClick={() => {
                if (!charge.running) {
                  charge.start();
                }
              }}
              onKeyDown={(event) => {
                if ((event.key === 'Enter' || event.key === ' ') && !charge.running) {
                  event.preventDefault();
                  charge.start();
                }
              }}
            >
              <svg viewBox="0 0 72 118" width="68" height="112" aria-hidden="true">
                <defs>
                  <clipPath id={`battery-clip-${vehicle.id}`}>
                    <rect x="9" y="18" width="54" height="90" rx="8" />
                  </clipPath>
                </defs>

                {/* Battery terminal cap */}
                <rect x="24" y="5" width="24" height="8" rx="3" fill="#191B20" />

                {/* Subtle inner background */}
                <rect x="9" y="18" width="54" height="90" rx="8" fill="#F1F3F5" />

                {/* Animated charge fill rising from bottom */}
                <g clipPath={`url(#battery-clip-${vehicle.id})`}>
                  <rect
                    x="9"
                    y="18"
                    width="54"
                    height="90"
                    fill="var(--accent)"
                    style={{
                      transformOrigin: '36px 108px',
                      transform: `scaleY(${fillFraction.toFixed(4)})`,
                    }}
                  />
                </g>

                {/* Crisp static battery outline */}
                <rect
                  x="7.5"
                  y="16.5"
                  width="57"
                  height="93"
                  rx="9.5"
                  fill="none"
                  stroke="#191B20"
                  strokeWidth="2.8"
                />

                {/* Centered lightning bolt glyph */}
                <path
                  d="M38.5 46 L27.5 64.5 H35.5 L33.5 79 L44.5 60.5 H36.5 Z"
                  fill={charge.progress > 0.45 ? 'var(--accent-ink)' : '#191B20'}
                />
              </svg>
            </div>

            <div className="battery__stat">
              <span className="battery__stat-val tabular-nums">{simulatedMinutes}</span>
              <span className="battery__stat-label">sim min</span>
            </div>
          </div>

          <p className="battery__charge-curve tabular-nums">
            {charge.running
              ? `Illustrative DC rate · ${liveChargeKW} kW`
              : charge.completed
                ? `Taper complete · ${liveChargeKW} kW at 80%`
                : `Peak concept DC · up to ${peakChargeKW} kW`}
          </p>

          <p className="battery__power-label">Motor output</p>
          <p className="battery__power-val tabular-nums">{vehicle.motorKW} kW</p>
          <p className="battery__power-sub">
            {vehicle.sprintNote} · 10–80% demo in {vehicle.chargeMinutes} min
          </p>

          <div className="battery__actions">
            <button
              type="button"
              className={`battery__btn ${charge.completed ? 'battery__btn--primary' : ''}`}
              onClick={charge.start}
              disabled={charge.running}
            >
              {charge.running ? (
                'Simulating charge…'
              ) : charge.completed ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <RotateCcw size={14} aria-hidden="true" />
                  Replay charge
                </span>
              ) : (
                'Start charging'
              )}
            </button>
          </div>

          {/* Polite live announcement fired only when simulation finishes */}
          <div className="sr-only" aria-live="polite">
            {charge.completed
              ? `Illustrative charge simulation complete for AUVREN ${vehicle.name}: 80 percent reached in ${vehicle.chargeMinutes} simulated minutes.`
              : ''}
          </div>
        </div>

        {/* Right column: cropped left-facing nose on desktop, full uncropped vehicle on mobile + aperture hotspot */}
        <div className="battery__car-col">
          <div className="battery__nose-wrap">
            <div className="battery__nose-occlusion" aria-hidden="true" />
            <div className="battery__nose-shadow" aria-hidden="true" />
            <VehicleImage
              src={assets.nose}
              alt={`AUVREN ${vehicle.name} front three-quarter nose close-up`}
              width={1320}
              height={720}
              className="battery__nose-img"
              loading="lazy"
              observeViewport
              materialModelId={vehicle.id}
            />

            <button
              ref={hotspotRef}
              type="button"
              className={`battery__hotspot ${charge.completed ? 'battery__hotspot--ready' : ''}`}
              aria-label={`Reveal AUVREN ${vehicle.name} exterior lighting`}
              onClick={() => onRevealBody(hotspotRef.current)}
            >
              <Plus size={20} strokeWidth={2.2} aria-hidden="true" />
              <span className="battery__hotspot-label" aria-hidden="true">
                Reveal exterior
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
