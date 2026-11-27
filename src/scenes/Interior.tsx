import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Maximize2, X } from 'lucide-react';
import type { Vehicle } from '../data/vehicles';
import type { VehicleAssets } from '../assets/manifest';
import { VehicleImage } from '../components/VehicleImage';
import { soundEngine } from '../audio/soundEngine';

interface InteriorSceneProps {
  vehicle: Vehicle;
  assets: VehicleAssets;
  onDiscoverLaunch: () => void;
}

export function InteriorScene({
  vehicle,
  assets,
  onDiscoverLaunch,
}: InteriorSceneProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close interior detail and trigger cabin rise acoustic swell on model/scene entry
  useEffect(() => {
    setDetailOpen(false);
    soundEngine.playCabinRise();
  }, [vehicle.id]);

  // Accessible Escape key & focus management for detail modal
  useEffect(() => {
    if (!detailOpen) return;

    const timer = window.setTimeout(() => {
      closeRef.current?.focus();
    }, 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        soundEngine.playDetailChime(false);
        setDetailOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [detailOpen]);

  const openDetail = () => {
    soundEngine.playDetailChime(true);
    setDetailOpen(true);
  };

  const closeDetail = () => {
    soundEngine.playDetailChime(false);
    setDetailOpen(false);
    window.setTimeout(() => {
      triggerRef.current?.focus();
    }, 20);
  };

  return (
    <section
      className="scene scene-interior"
      aria-label={`AUVREN ${vehicle.name} interior architecture`}
    >
      <div className="dark-pavilion-light" aria-hidden="true" />

      {/* Subtle elevated headlight echo transitioning from Body -> Interior (matches Reference Frame 11) */}
      <div className="interior__lamp-echo" aria-hidden="true">
        <VehicleImage
          src={assets.frontLit}
          alt=""
          width={1376}
          height={768}
          loading="lazy"
          observeViewport
        />
      </div>

      <div className="interior__header">
        <p className="interior__kicker">
          AUVREN {vehicle.name} · {vehicle.seats}-SEAT ARCHITECTURAL CABIN
        </p>
        <h2 className="interior__title">
          INTERIOR
          <br />
          OF THE FUTURE
        </h2>
        <p className="interior__sub">{vehicle.interiorSubtitle}</p>
        <div className="interior__actions">
          <button
            ref={triggerRef}
            type="button"
            className="dark-link-btn"
            aria-haspopup="dialog"
            aria-expanded={detailOpen}
            onClick={openDetail}
          >
            <Maximize2 size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Show interior specs</span>
          </button>
          <button
            type="button"
            className="dark-subtle-btn"
            onClick={onDiscoverLaunch}
          >
            <span>Discover launch</span>
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Full uncropped roofless top-down cabin cutaway rising smoothly into view */}
      <div className="interior__cabin-wrap">
        <div className="interior__cabin-halo" aria-hidden="true" />
        <div key={vehicle.id} className="interior__cabin-rise">
          <VehicleImage
            src={assets.cabin}
            alt={`AUVREN ${vehicle.name} full roofless ${vehicle.seats}-seat interior architectural cutaway`}
            width={1376}
            height={768}
            className="interior__cabin-img"
            loading="lazy"
            observeViewport
          />
        </div>
      </div>

      {/* Accessible full-screen cabin detail view */}
      {detailOpen && (
        <div
          className="interior-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="interior-modal-title"
        >
          <div className="interior-modal__bar">
            <span className="interior-modal__kicker">
              AUVREN {vehicle.name} · {vehicle.seats}-SEAT CONCEPT ARCHITECTURE
            </span>
            <button
              ref={closeRef}
              type="button"
              className="interior-modal__close"
              onClick={closeDetail}
            >
              <X size={16} aria-hidden="true" />
              <span>Close interior</span>
            </button>
          </div>

          <div className="interior-modal__grid">
            <div className="interior-modal__media">
              <VehicleImage
                src={assets.cabin}
                alt={`Full top-down cutaway of the AUVREN ${vehicle.name} ${vehicle.seats}-seat cabin`}
                width={1376}
                height={768}
                loading="eager"
                observeViewport={false}
              />
            </div>

            <div className="interior-modal__specs">
              <h2 id="interior-modal-title">{vehicle.name} Cabin</h2>
              <p className="interior-modal__lead">{vehicle.interiorSubtitle}</p>

              <ul className="interior-modal__list">
                <li>
                  <span className="interior-modal__item-label">Layout</span>
                  <span className="interior-modal__item-val">{vehicle.interior.layout}</span>
                </li>
                <li>
                  <span className="interior-modal__item-label">Materials</span>
                  <span className="interior-modal__item-val">{vehicle.interior.materials}</span>
                </li>
                <li>
                  <span className="interior-modal__item-label">Center console</span>
                  <span className="interior-modal__item-val">{vehicle.interior.console}</span>
                </li>
                <li>
                  <span className="interior-modal__item-label">Ambient light</span>
                  <span className="interior-modal__item-val">{vehicle.interior.lighting}</span>
                </li>
                {vehicle.interior.highlights.map((item) => (
                  <li key={item.label}>
                    <span className="interior-modal__item-label">{item.label}</span>
                    <span className="interior-modal__item-val">{item.value}</span>
                  </li>
                ))}
              </ul>

              <p className="interior-modal__note">
                Fictional concept interior study · Illustrative design specifications only.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
