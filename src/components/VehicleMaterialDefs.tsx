import { VEHICLES } from '../data/vehicles';

/**
 * Global GPU-composited SVG material shader definitions for AUVREN vehicles.
 * Applies calibrated studio shadow-lift (eliminating harsh crushed black under-shadows),
 * balanced key exposure, metallic clearcoat micro-contrast, and subtle Kelvin warmth
 * per model so every vehicle shares cohesive gallery lighting across all scenes.
 */
export function VehicleMaterialDefs() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={0}
      height={0}
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        {VEHICLES.map((vehicle) => {
          const s = vehicle.materialShader;
          const baseSlope = s.brightness * s.contrast;
          // Lift deep black shadows gently while keeping highlights crisp and natural
          const baseIntercept = s.shadowLift - 0.5 * (s.contrast - 1);
          const rSlope = baseSlope * (1 + s.warmth);
          const gSlope = baseSlope * (1 + s.warmth * 0.25);
          const bSlope = baseSlope * (1 - s.warmth * 0.85);

          return (
            <filter
              key={vehicle.id}
              id={`auvren-mat-${vehicle.id}`}
              colorInterpolationFilters="sRGB"
              x="-2%"
              y="-2%"
              width="104%"
              height="104%"
            >
              {/* Stage 1: Clearcoat specular curve & balanced shadow lift (no crushed blacks) */}
              <feComponentTransfer result="shaded">
                <feFuncR
                  type="gamma"
                  amplitude={Number(rSlope.toFixed(4))}
                  exponent={Number(s.clearcoatSpec.toFixed(4))}
                  offset={Number(baseIntercept.toFixed(4))}
                />
                <feFuncG
                  type="gamma"
                  amplitude={Number(gSlope.toFixed(4))}
                  exponent={Number(s.clearcoatSpec.toFixed(4))}
                  offset={Number(baseIntercept.toFixed(4))}
                />
                <feFuncB
                  type="gamma"
                  amplitude={Number(bSlope.toFixed(4))}
                  exponent={Number(s.clearcoatSpec.toFixed(4))}
                  offset={Number(baseIntercept.toFixed(4))}
                />
                <feFuncA type="identity" />
              </feComponentTransfer>

              {/* Stage 2: Calibrated metallic pigment saturation */}
              <feColorMatrix
                in="shaded"
                type="saturate"
                values={s.saturation.toFixed(3)}
              />
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}
