import { useEffect, useState } from 'react';
import { ArrowRight, Sun } from 'lucide-react';
import type { Vehicle } from '../data/vehicles';
import type { VehicleAssets } from '../assets/manifest';
import { VehicleImage } from '../components/VehicleImage';
import { prefersReducedMotion } from '../motion/controller';
import { soundEngine } from '../audio/soundEngine';

interface BodySceneProps {
  vehicle: Vehicle;
  assets: VehicleAssets;
  isOverlayPreview?: boolean;
  fromAperture?: boolean;
  onExploreInterior: () => void;
}

export function BodyScene({
  vehicle,
  assets,
  isOverlayPreview = false,
  fromAperture = false,
  onExploreInterior,
}: BodySceneProps) {
  // Keep the vehicle shrouded in deep obsidian mystery, awakening headlights slowly from dim (halki) to bright (tez)
  const [lampOpacity, setLampOpacity] = useState<number>(() => {
    if (isOverlayPreview) return 0.02;
    if (prefersReducedMotion()) return 1;
    return 0.01;
  });

  useEffect(() => {
    if (isOverlayPreview) {
      setLampOpacity(0.02);
      return;
    }

    if (prefersReducedMotion()) {
      setLampOpacity(1);
      return;
    }

    setLampOpacity(0.01);

    // 3-stage progressive mysterious awakening:
    // 1) Faint first whisper of optics in pitch darkness (halki)
    const stage1 = window.setTimeout(() => {
      setLampOpacity(0.18);
    }, fromAperture ? 260 : 320);

    // 2) Steady warm intensification as contour whispers through shadow
    const stage2 = window.setTimeout(() => {
      setLampOpacity(0.48);
    }, fromAperture ? 1150 : 1220);

    // 3) Full crystalline headlight brilliance (tez) while body stays dark & mysterious
    const stage3 = window.setTimeout(() => {
      setLampOpacity(1);
    }, fromAperture ? 2100 : 2180);

    return () => {
      window.clearTimeout(stage1);
      window.clearTimeout(stage2);
      window.clearTimeout(stage3);
    };
  }, [vehicle.id, isOverlayPreview, fromAperture]);

  const toggleLights = () => {
    setLampOpacity((prev) => {
      const nextLit = prev <= 0.5;
      soundEngine.playLampIgnition(nextLit);
      return nextLit ? 1 : 0.01;
    });
  };

  return (
    <section
      className="scene scene-body"
      style={{ '--lamp-opacity': lampOpacity } as React.CSSProperties}
      aria-label={`AUVREN ${vehicle.name} exterior lighting reveal`}
    >
      {/* Pure obsidian dark pavilion atmosphere — keeps focus strictly on the mysterious headlight reveal */}
      <div className="dark-pavilion-light dark-pavilion-light--body" aria-hidden="true" />

      <div className="body__header">
        <p className="body__kicker">AUVREN {vehicle.name} · EXTERIOR ARCHITECTURE</p>
        <h2 className="body__title">
          THE NEXT ERA
          <br />
          OF MOBILITY
        </h2>
      </div>

      {/* Pixel-locked 1376:768 dark silhouette, calibrated headlight pair & subtle lens-aligned floor spill */}
      <div className="body__stage">
        <div className="body__frame">
          <VehicleImage
            src={assets.frontDark}
            alt={`AUVREN ${vehicle.name} front exterior silhouette emerging from darkness`}
            width={1376}
            height={768}
            className="body__img body__img--base"
            loading="eager"
            decoding="sync"
            observeViewport={false}
          />
          <VehicleImage
            src={assets.frontLit}
            alt={`AUVREN ${vehicle.name} illuminated crystalline Matrix LED headlights and sculpted front fascia`}
            width={1376}
            height={768}
            className="body__img body__img--lit"
            loading="eager"
            decoding="sync"
            observeViewport={false}
          />

          {/* Physically anchored subtle forward floor reflections coupled directly to --lamp-opacity */}
          <div className="body__spill-layer" aria-hidden="true">
            {([vehicle.bodyCalibration.left, vehicle.bodyCalibration.right] as const).map(
              (lamp, idx) => (
                <div
                  key={idx}
                  className="body__lens-spill"
                  style={{
                    left: `${(lamp.x * 100).toFixed(2)}%`,
                    top: `${(vehicle.bodyCalibration.floorY * 100).toFixed(2)}%`,
                    width: `${(lamp.width * 215).toFixed(2)}%`,
                  }}
                />
              ),
            )}
          </div>
        </div>
      </div>

      <div className="body__footer">
        <p className="body__caption">{vehicle.bodyCaption}</p>
        <div
          className={`body__controls ${isOverlayPreview ? 'body__controls--placeholder' : ''}`}
          aria-hidden={isOverlayPreview ? 'true' : undefined}
        >
          <button
            type="button"
            className="dark-subtle-btn"
            tabIndex={isOverlayPreview ? -1 : undefined}
            onClick={toggleLights}
            aria-pressed={lampOpacity > 0.5}
          >
            <Sun size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{lampOpacity > 0.5 ? 'Dim optics' : 'Illuminate optics'}</span>
          </button>
          <button
            type="button"
            className="dark-link-btn"
            tabIndex={isOverlayPreview ? -1 : undefined}
            onClick={onExploreInterior}
          >
            <span>Explore interior</span>
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
