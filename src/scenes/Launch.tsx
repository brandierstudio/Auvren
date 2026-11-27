import { useState } from 'react';
import { ArrowRight, Check, MapPin, Power, ShieldCheck } from 'lucide-react';
import type { ModelId, Vehicle } from '../data/vehicles';
import { LAUNCH_SHOWROOM_BG, type VehicleAssets } from '../assets/manifest';
import { VehicleImage } from '../components/VehicleImage';
import { AuvrenMark } from '../components/AuvrenMark';
import { soundEngine } from '../audio/soundEngine';

interface LaunchSceneProps {
  vehicle: Vehicle;
  assets: VehicleAssets;
  onExploreLineup: () => void;
}

type EditionId = 'atelier' | 'signature' | 'founders';

interface EditionSpec {
  id: EditionId;
  name: string;
  trim: string;
  delivery: string;
}

const EDITIONS: readonly EditionSpec[] = [
  {
    id: 'atelier',
    name: 'Atelier',
    trim: 'Aniline hide · Open-pore ash · 21" Turbine Forged',
    delivery: 'Q4 2026',
  },
  {
    id: 'signature',
    name: 'Signature',
    trim: 'Acoustic carbon weave · Alcantara · 21" Graphite Y-Spoke',
    delivery: 'Q1 2027',
  },
  {
    id: 'founders',
    name: 'Founders',
    trim: 'Numbered titanium plaque · Bespoke two-tone · 22" Monobloc',
    delivery: 'Priority Handover',
  },
];

const FLAGSHIP_STUDIOS = ['Zurich', 'Munich', 'Tokyo', 'Los Angeles', 'Dubai'] as const;

interface SavedAllocation {
  modelId: ModelId;
  edition: EditionId;
  studio: string;
  passCode: string;
}

const STORAGE_KEY = 'auvren_private_premiere_allocations_v2';

function readAllocations(): Record<string, SavedAllocation> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function buildPassCode(modelId: ModelId, edition: EditionId): string {
  const edCode = edition === 'founders' ? 'FND' : edition === 'signature' ? 'SIG' : 'ATL';
  const serial = 200 + ((modelId.charCodeAt(0) * 19 + edition.charCodeAt(0) * 7) % 699);
  return `AUV-${modelId.toUpperCase()}-${edCode}-${serial}`;
}

export function LaunchScene({
  vehicle,
  assets,
  onExploreLineup,
}: LaunchSceneProps) {
  const [edition, setEdition] = useState<EditionId>('atelier');
  const [studio, setStudio] = useState<string>(FLAGSHIP_STUDIOS[0]);
  const [igniting, setIgniting] = useState(false);
  const [roomFailed, setRoomFailed] = useState(false);
  const [allocations, setAllocations] = useState<Record<string, SavedAllocation>>(() =>
    typeof window !== 'undefined' ? readAllocations() : {},
  );

  const savedPass = allocations[vehicle.id];
  const activeEdition = EDITIONS.find((e) => e.id === (savedPass?.edition ?? edition)) ?? EDITIONS[0];
  const profile = vehicle.stageProfile;
  const launch = vehicle.launchProfile;
  const [ambLeft, ambRight, ambBottom] = profile.ambientBox;

  const handleReservePass = () => {
    soundEngine.playDetailChime(!savedPass);
    setAllocations((prev) => {
      const next = { ...prev };
      if (next[vehicle.id]) {
        delete next[vehicle.id];
      } else {
        next[vehicle.id] = {
          modelId: vehicle.id,
          edition,
          studio,
          passCode: buildPassCode(vehicle.id, edition),
        };
      }
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore restricted storage environments
      }
      return next;
    });
  };

  const handleIgnitePreview = () => {
    soundEngine.playVehicleStartup(vehicle.id);
    setIgniting(true);
    window.setTimeout(() => setIgniting(false), 1200);
  };

  return (
    <section
      className="scene scene-launch"
      aria-label={`AUVREN ${vehicle.name} circular turntable flagship showroom`}
    >
      {/* Unified locked-geometry architectural showroom viewport (turntable + car share exact 1376:768 plane) */}
      <div className="launch__stage-viewport">
        <div className="launch__stage-canvas">
          {!roomFailed ? (
            <img
              src={LAUNCH_SHOWROOM_BG}
              alt=""
              width={1376}
              height={768}
              className="launch__room-img"
              loading="eager"
              decoding="sync"
              referrerPolicy="no-referrer"
              draggable={false}
              aria-hidden="true"
              onError={() => setRoomFailed(true)}
            />
          ) : (
            <div className="launch__room-fallback" aria-hidden="true" />
          )}

          {/* Individually calibrated vehicle anchored squarely onto the circular white turntable */}
          <div
            className={`launch__car-wrap ${igniting ? 'launch__car-wrap--igniting' : ''}`}
            style={{
              width: `${launch.widthPct}%`,
              top: `${launch.topPct}%`,
            }}
          >
            <div className="hero__grounding" aria-hidden="true">
              {/* Restrained diffuse studio ambient occlusion under wheelbase */}
              <div
                className="hero__car-ambient hero__car-ambient--showroom"
                style={{
                  left: `${ambLeft}%`,
                  right: `${ambRight}%`,
                  bottom: `${ambBottom}%`,
                }}
              />

              {/* Individual crisp tire-to-turntable contact shadows locked to scaled tire treads */}
              {profile.wheels.map((w, idx) => {
                const mappedX = 50 + (w.x - 50) * launch.scale + launch.offsetX;
                const mappedY = 96.3 + (w.y - 96.3) * launch.scale + launch.offsetY;
                return (
                  <div
                    key={idx}
                    className="hero__tire-contact hero__tire-contact--showroom"
                    style={{
                      left: `${mappedX}%`,
                      top: `${mappedY}%`,
                      width: `${w.w * launch.scale}%`,
                      height: `${w.h * launch.scale}%`,
                    }}
                  />
                );
              })}
            </div>

            <div
              className="launch__car-calibrated"
              style={{
                transform: `translate3d(${launch.offsetX}%, ${launch.offsetY}%, 0) scale(${launch.scale})`,
                transformOrigin: '50% 96.3%',
              }}
            >
              <VehicleImage
                src={assets.hero}
                alt={`AUVREN ${vehicle.name} ${vehicle.kind} displayed on the circular turntable in the AUVREN Flagship Showroom`}
                width={1360}
                height={720}
                className="launch__car-img"
                loading="eager"
                decoding="sync"
                observeViewport={false}
                materialModelId={vehicle.id}
              />
            </div>
          </div>
        </div>

        {/* Soft bottom foreground gradient scrim ensuring clear contrast for the showroom floor console */}
        <div className="launch__floor-scrim" aria-hidden="true" />
      </div>

      {/* Minimalist gallery HUD: quiet architectural title lockup + sleek floor console */}
      <div className="launch__hud">
        <header className="launch__header">
          <div className="launch__brand-lockup" aria-hidden="true">
            <AuvrenMark size={16} />
            <span>AUVREN · FLAGSHIP SHOWROOM</span>
          </div>
          <h2 className="launch__title">{vehicle.name}</h2>
          <p className="launch__subtitle">
            {vehicle.kind} · {vehicle.description}
          </p>
        </header>

        <div className="launch__console">
          <div className="launch__telemetry" aria-label={`AUVREN ${vehicle.name} key specifications`}>
            <div className="launch__metric">
              <span className="launch__spec-label">Est. Range</span>
              <span className="launch__spec-value tabular-nums">
                {vehicle.range[0]}–{vehicle.range[1]} km
              </span>
            </div>
            <div className="launch__metric">
              <span className="launch__spec-label">Peak Output</span>
              <span className="launch__spec-value tabular-nums">{vehicle.motorKW} kW</span>
            </div>
            <div className="launch__metric">
              <span className="launch__spec-label">10–80% DC</span>
              <span className="launch__spec-value tabular-nums">{vehicle.chargeMinutes} min</span>
            </div>
            <div className="launch__metric">
              <span className="launch__spec-label">Cabin</span>
              <span className="launch__spec-value">{vehicle.seats} Seats</span>
            </div>
          </div>

          <div className="launch__selectors">
            <div className="launch__selector-group">
              <span className="launch__panel-label">Edition</span>
              <div className="launch__editions" role="group" aria-label="Showroom edition">
                {EDITIONS.map((ed) => {
                  const isSelected = (savedPass?.edition ?? edition) === ed.id;
                  return (
                    <button
                      key={ed.id}
                      type="button"
                      className={`launch__edition-btn ${isSelected ? 'launch__edition-btn--active' : ''}`}
                      aria-pressed={isSelected}
                      disabled={Boolean(savedPass)}
                      onClick={() => {
                        setEdition(ed.id);
                        soundEngine.playNavTick();
                      }}
                    >
                      {ed.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="launch__selector-divider" aria-hidden="true" />

            <div className="launch__selector-group">
              <span className="launch__panel-label">
                <MapPin size={11} aria-hidden="true" />
                <span>Gallery</span>
              </span>
              <div className="launch__cities" role="group" aria-label="Showroom city">
                {FLAGSHIP_STUDIOS.map((city) => {
                  const activeCity = (savedPass?.studio ?? studio) === city;
                  return (
                    <button
                      key={city}
                      type="button"
                      className={`launch__city-btn ${activeCity ? 'launch__city-btn--active' : ''}`}
                      aria-pressed={activeCity}
                      disabled={Boolean(savedPass)}
                      onClick={() => {
                        setStudio(city);
                        soundEngine.playNavTick();
                      }}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="launch__trim-detail">
            {activeEdition.trim} · {activeEdition.delivery}
          </p>

          {savedPass && (
            <div className="launch__pass" role="status" aria-live="polite">
              <div className="launch__pass-badge">
                <ShieldCheck size={15} aria-hidden="true" />
                <span>PRIVATE SHOWROOM PASS</span>
              </div>
              <div className="launch__pass-meta">
                <span className="launch__pass-code tabular-nums">{savedPass.passCode}</span>
                <span className="launch__pass-desc">
                  AUVREN {vehicle.name} · {activeEdition.name} · {savedPass.studio}
                </span>
              </div>
            </div>
          )}

          <div className="launch__actions">
            <button
              type="button"
              className="launch__btn-primary"
              aria-pressed={Boolean(savedPass)}
              onClick={handleReservePass}
            >
              {savedPass ? (
                <>
                  <Check size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>Viewing Reserved · Cancel</span>
                </>
              ) : (
                <>
                  <span>Book Private Showroom</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </>
              )}
            </button>

            <button
              type="button"
              className={`launch__btn-secondary ${igniting ? 'launch__btn-secondary--active' : ''}`}
              onClick={handleIgnitePreview}
            >
              <Power size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>Start {vehicle.name}</span>
            </button>

            <button
              type="button"
              className="launch__btn-secondary"
              onClick={onExploreLineup}
            >
              <span>All Models</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
