import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { VEHICLE_ASSETS } from '../assets/manifest';
import { VEHICLES, type ModelId } from '../data/vehicles';
import { AuvrenMark } from './AuvrenMark';
import { soundEngine } from '../audio/soundEngine';

interface ModelRailProps {
  open: boolean;
  selectedModel: ModelId;
  pendingModel: ModelId | null;
  onSelectModel: (id: ModelId) => void;
  onClose: () => void;
  onReturnHero: () => void;
}

export function ModelRail({
  open,
  selectedModel,
  pendingModel,
  onSelectModel,
  onClose,
  onReturnHero,
}: ModelRailProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastPointerClickAtRef = useRef<number>(0);

  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <>
      <div
        className={`rail-backdrop ${open ? 'rail-backdrop--open' : ''}`}
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        id="auvren-model-rail"
        className={`model-rail ${open ? 'model-rail--open' : ''}`}
        aria-label="AUVREN concept vehicle lineup"
        aria-hidden={!open}
        inert={!open}
      >
        <button
          ref={closeBtnRef}
          type="button"
          className="model-rail__close"
          aria-label="Close vehicle lineup"
          onClick={onClose}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="model-rail__brand"
          aria-label="AUVREN — return to current model hero"
          onClick={() => {
            onReturnHero();
            onClose();
          }}
        >
          <AuvrenMark size={24} />
          <span className="model-rail__wordmark">AUVREN</span>
        </button>

        <div className="model-rail__list" role="group" aria-label="Select concept model">
          {VEHICLES.map((vehicle) => {
            const isSelected = selectedModel === vehicle.id;
            const isPending = pendingModel === vehicle.id;
            const thumbSrc = VEHICLE_ASSETS[vehicle.id].thumb;

            return (
              <button
                key={vehicle.id}
                type="button"
                className={`model-rail__item ${isSelected ? 'model-rail__item--active' : ''}`}
                style={{ '--item-ring': vehicle.routeStroke } as React.CSSProperties}
                aria-pressed={isSelected}
                aria-label={`Select AUVREN ${vehicle.name}, ${vehicle.kind}`}
                onPointerDown={() => {
                  lastPointerClickAtRef.current = performance.now();
                  soundEngine.playModelRailClick(vehicle.id);
                }}
                onClick={() => {
                  // Ensure keyboard Enter/Space activation also gets instant tactile click without double-firing on pointer
                  if (performance.now() - lastPointerClickAtRef.current > 350) {
                    soundEngine.playModelRailClick(vehicle.id);
                  }
                  onSelectModel(vehicle.id);
                }}
              >
                {open ? (
                  <img
                    src={thumbSrc}
                    alt=""
                    width={300}
                    height={170}
                    className="model-rail__thumb"
                    style={{ filter: `url(#auvren-mat-${vehicle.id})` }}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="model-rail__thumb" aria-hidden="true" />
                )}
                <span className="model-rail__label">
                  {isPending ? '…' : vehicle.name}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
}
