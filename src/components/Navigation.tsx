import type { RefObject } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { Scene, Vehicle } from '../data/vehicles';
import { AuvrenMark } from './AuvrenMark';

interface NavigationProps {
  vehicle: Vehicle;
  activeScene: Scene;
  railOpen: boolean;
  soundEnabled: boolean;
  introActive: boolean;
  onToggleRail: () => void;
  onToggleSound: () => void;
  onSelectScene: (scene: Scene) => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}

const SCENE_LABELS: readonly { id: Scene; label: string; shortLabel: string }[] = [
  { id: 'hero', label: 'MODEL', shortLabel: 'MODEL' },
  { id: 'range', label: 'RANGE', shortLabel: 'RANGE' },
  { id: 'battery', label: 'BATTERY', shortLabel: 'CHARGE' },
  { id: 'body', label: 'BODY', shortLabel: 'BODY' },
  { id: 'interior', label: 'INTERIOR', shortLabel: 'CABIN' },
  { id: 'launch', label: 'LAUNCH', shortLabel: 'LAUNCH' },
];

export function Navigation({
  vehicle,
  activeScene,
  railOpen,
  soundEnabled,
  introActive,
  onToggleRail,
  onToggleSound,
  onSelectScene,
  menuButtonRef,
}: NavigationProps) {
  return (
    <>
      {/* Open, frameless reference-faithful top navigation bar — zero glass pill wrapper, zero overlap */}
      <header className="top-chrome">
        <div className="top-chrome__inner">
          {/* Top-Left AUVREN Car-Switcher Bar Button (logo moved here from nav bar; IntroSplash flies straight into it) */}
          <div className={`brand-cluster ${railOpen ? 'brand-cluster--dim' : ''}`}>
            <button
              ref={menuButtonRef}
              type="button"
              className="brand-cluster__bar-btn"
              aria-label={`Switch AUVREN vehicle lineup — currently ${vehicle.name}`}
              aria-expanded={railOpen}
              aria-controls="auvren-model-rail"
              title="Switch AUVREN vehicle"
              onClick={onToggleRail}
            >
              <span
                data-brand-logo-mark
                className={`brand-cluster__mark-slot ${introActive ? 'brand-cluster__mark-slot--hidden' : ''}`}
              >
                <AuvrenMark size={22} />
              </span>
            </button>
          </div>

          {/* Center-Right Reference Editorial Nav Links — open directly on the studio canvas */}
          <nav className="top-chrome__nav" aria-label="Showroom sections">
            {SCENE_LABELS.map((item) => {
              const label = item.id === 'hero' ? vehicle.name : item.label;
              const isActive = activeScene === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`top-chrome__link ${isActive ? 'top-chrome__link--active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectScene(item.id)}
                >
                  <span className="top-chrome__link-text">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Mobile active model trigger (clean, frameless editorial badge on <=767px) */}
          <button
            type="button"
            className="top-chrome__mobile-model"
            aria-label={`Switch vehicle, currently ${vehicle.name}`}
            onClick={onToggleRail}
          >
            <span>{vehicle.name}</span>
          </button>

          {/* Minimal top-right sound toggle — clean and separated from nav links */}
          <button
            type="button"
            className="sound-toggle"
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute showroom audio' : 'Unmute showroom audio'}
            title={soundEnabled ? 'Sound on' : 'Sound muted'}
            onClick={onToggleSound}
          >
            {soundEnabled ? (
              <Volume2 size={16} strokeWidth={1.65} aria-hidden="true" />
            ) : (
              <VolumeX size={16} strokeWidth={1.65} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Slim Bottom Section Strip (thumb-friendly 9:16 navigation, zero overlap) */}
      <nav
        className="mobile-dock"
        aria-label="Mobile showroom sections"
      >
        <div className="mobile-dock__bar">
          {SCENE_LABELS.map((item) => {
            const label = item.id === 'hero' ? vehicle.name : item.shortLabel;
            const isActive = activeScene === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-dock__btn ${isActive ? 'mobile-dock__btn--active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectScene(item.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
