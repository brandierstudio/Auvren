import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Power } from 'lucide-react';
import type {
  ModelId,
  Vehicle,
  VehicleMaterialShader,
  VehicleStageProfile,
} from '../data/vehicles';
import type { VehicleAssets } from '../assets/manifest';
import { VehicleImage } from '../components/VehicleImage';
import { CarMaterialDissolve } from '../components/CarMaterialDissolve';
import {
  HeroEnvironmentBackdrop,
  HeroEnvironmentForeground,
} from '../components/HeroEnvironment';
import { prefersReducedMotion } from '../motion/controller';
import { flipFrames, MOTION_EASE_ARRIVAL } from '../motion/sceneMotion';
import { soundEngine } from '../audio/soundEngine';

interface HeroSceneProps {
  vehicle: Vehicle;
  assets: VehicleAssets;
  incomingFromRect?: DOMRect | null;
  onStartRange: (carRect: DOMRect | null) => void;
  onRegisterCarRef?: (el: HTMLElement | null) => void;
}

interface DissolveTransitionState {
  fromId: ModelId;
  fromSrc: string;
  fromProfile: VehicleStageProfile;
  fromShader: VehicleMaterialShader;
  toId: ModelId;
  toSrc: string;
  toProfile: VehicleStageProfile;
  toShader: VehicleMaterialShader;
  token: number;
}

function profileTransformStyle(profile: VehicleStageProfile): React.CSSProperties {
  return {
    transform: `translate3d(${profile.offsetX}%, ${profile.offsetY}%, 0) scale(${profile.scale})`,
    transformOrigin: '50% 96.3%',
  };
}

function VehicleGroundingLayers({
  profile,
}: {
  profile: VehicleStageProfile;
}) {
  const [ambLeft, ambRight, ambBottom] = profile.ambientBox;
  return (
    <div className="hero__grounding" aria-hidden="true">
      {/* Soft underbody ambient shadow anchored to the vehicle's wheelbase */}
      <div
        className="hero__car-ambient"
        style={{
          left: `${ambLeft}%`,
          right: `${ambRight}%`,
          bottom: `${ambBottom}%`,
        }}
      />

      {/* Physically positioned dark contact shadows directly under each tire (exact bottom-center scale mapping) */}
      {profile.wheels.map((w, idx) => {
        const mappedX = 50 + (w.x - 50) * profile.scale + profile.offsetX;
        const mappedY = 96.3 + (w.y - 96.3) * profile.scale + profile.offsetY;
        return (
          <div
            key={idx}
            className="hero__tire-contact"
            style={{
              left: `${mappedX}%`,
              top: `${mappedY}%`,
              width: `${w.w * profile.scale}%`,
              height: `${w.h * profile.scale}%`,
            }}
          />
        );
      })}
    </div>
  );
}

export function HeroScene({
  vehicle,
  assets,
  incomingFromRect,
  onStartRange,
  onRegisterCarRef,
}: HeroSceneProps) {
  const heroSectionRef = useRef<HTMLElement>(null);
  const envForegroundRef = useRef<HTMLDivElement>(null);
  const carMotionRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLParagraphElement>(null);
  const outGroundingRef = useRef<HTMLDivElement>(null);
  const inGroundingRef = useRef<HTMLDivElement>(null);

  const prevVehicleRef = useRef<{
    id: ModelId;
    src: string;
    profile: VehicleStageProfile;
    shader: VehicleMaterialShader;
  } | null>(null);
  const transitionTokenRef = useRef<number>(0);
  const igniteTimerRef = useRef<number | null>(null);

  const [dissolveState, setDissolveState] =
    useState<DissolveTransitionState | null>(null);
  const [igniting, setIgniting] = useState<boolean>(false);

  const triggerIgnitionPulse = useCallback((modelId: ModelId) => {
    if (igniteTimerRef.current) {
      window.clearTimeout(igniteTimerRef.current);
    }
    soundEngine.playVehicleStartup(modelId);
    setIgniting(true);
    igniteTimerRef.current = window.setTimeout(() => {
      setIgniting(false);
      igniteTimerRef.current = null;
    }, 1150);
  }, []);

  useEffect(() => {
    onRegisterCarRef?.(carMotionRef.current);
    return () => onRegisterCarRef?.(null);
  }, [onRegisterCarRef]);

  useEffect(() => {
    return () => {
      if (igniteTimerRef.current) {
        window.clearTimeout(igniteTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const prev = prevVehicleRef.current;
    const isModelSwitch = Boolean(prev && prev.id !== vehicle.id && !incomingFromRect);

    prevVehicleRef.current = {
      id: vehicle.id,
      src: assets.hero,
      profile: vehicle.stageProfile,
      shader: vehicle.materialShader,
    };

    const nextToken = ++transitionTokenRef.current;

    if (prefersReducedMotion()) {
      setDissolveState(null);
      return;
    }

    const carEl = carMotionRef.current;
    const wordEl = wordRef.current;
    const captionEl = captionRef.current;
    const anims: Animation[] = [];

    if (carEl && incomingFromRect) {
      // Smooth shared-car FLIP transfer returning from Range -> Hero
      setDissolveState(null);
      const toRect = carEl.getBoundingClientRect();
      if (toRect.width > 0) {
        anims.push(
          carEl.animate(flipFrames(incomingFromRect, toRect), {
            duration: 860,
            easing: MOTION_EASE_ARRIVAL,
          }),
        );
      }
    } else if (isModelSwitch && prev) {
      // Single-controller WebGL organic noise material dissolve (~1060ms)
      // Pedestal remains 100% stationary; vehicle stays locked in calibrated position & proportions.
      setDissolveState({
        fromId: prev.id,
        fromSrc: prev.src,
        fromProfile: prev.profile,
        fromShader: prev.shader,
        toId: vehicle.id,
        toSrc: assets.hero,
        toProfile: vehicle.stageProfile,
        toShader: vehicle.materialShader,
        token: nextToken,
      });

      // Single whisper-soft acoustic air cue only if user explicitly turned audio on
      soundEngine.playParticleDissolve(prev.id, vehicle.id);

      // Synchronized model typography & supporting text cross-dissolve (no bounce/scale pop)
      if (wordEl) {
        anims.push(
          wordEl.animate(
            [
              { opacity: 0.08, transform: 'translate3d(0, 6px, 0)' },
              { opacity: 0.25, offset: 0.35, transform: 'translate3d(0, 4px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: 1020, easing: 'cubic-bezier(0.22, 0.72, 0.25, 1)' },
          ),
        );
      }

      if (captionEl) {
        anims.push(
          captionEl.animate(
            [
              { opacity: 0.12, transform: 'translate3d(0, 4px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: 920, easing: 'cubic-bezier(0.22, 0.72, 0.25, 1)' },
          ),
        );
      }
    } else if (carEl) {
      // Calm showroom entrance on initial mount
      setDissolveState(null);
      anims.push(
        carEl.animate(
          [
            { opacity: 0.01 },
            { opacity: 1 },
          ],
          { duration: 640, easing: 'cubic-bezier(0.22, 0.72, 0.25, 1)' },
        ),
      );

      if (wordEl) {
        anims.push(
          wordEl.animate(
            [
              { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            ],
            { duration: 720, easing: MOTION_EASE_ARRIVAL },
          ),
        );
      }
    }

    return () => {
      anims.forEach((a) => a.cancel());
    };
  }, [vehicle.id, vehicle.stageProfile, vehicle.materialShader, assets.hero, incomingFromRect]);

  const handleDissolveProgress = useCallback((outVis: number, inVis: number) => {
    if (outGroundingRef.current) {
      outGroundingRef.current.style.opacity = outVis.toFixed(3);
    }
    if (inGroundingRef.current) {
      inGroundingRef.current.style.opacity = inVis.toFixed(3);
    }
  }, []);

  const handleDissolveComplete = useCallback((completedToken: number) => {
    if (completedToken !== transitionTokenRef.current) return;
    setDissolveState(null);
  }, []);

  const isDissolving = Boolean(dissolveState);

  return (
    <section
      ref={heroSectionRef}
      className="scene scene-hero"
      style={{ '--theme-opacity': vehicle.heroThemeOpacity } as React.CSSProperties}
      aria-label={`AUVREN ${vehicle.name} hero showcase`}
    >
      {/* z-index 0: Photorealistic living 2.5D environment backdrop + atmospheric drift (Hero only) */}
      <HeroEnvironmentBackdrop
        modelId={vehicle.id}
        outgoingModelId={dissolveState?.fromId ?? null}
        stageRef={heroSectionRef}
        foregroundParallaxRef={envForegroundRef}
      />

      {/* z-index 2: Unified translucent compositing group holding BOTH original silver-blue field & model curved accent */}
      <div className="hero__color-composite" aria-hidden="true">
        <div className="hero__silver-field" />
        <svg
          className="hero__curve"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
        >
          <path
            className="hero__curve-fill"
            fill="var(--tint)"
            d="M458 0 H1000 V518 C735 505 572 288 458 0 Z"
          />
        </svg>
      </div>

      {/* z-index 2: Calm lower readability veil protecting caption & primary controls without obscuring upper scenery */}
      <div className="hero__bottom-veil" aria-hidden="true" />

      {/* Architectural pavilion overhead diffused linear light strips & soft volumetric studio bounce */}
      <div className="studio-lights" aria-hidden="true">
        <div className="studio-lights__strip studio-lights__strip--left" />
        <div className="studio-lights__strip studio-lights__strip--right" />
        <div className="studio-lights__cone" />
      </div>

      {/* z-index 3: Oversized ultra-light 4-letter model word behind the vehicle (static) */}
      <div ref={wordRef} className="hero__word-wrap">
        <h1 className="hero__word">{vehicle.name}</h1>
      </div>

      {/* z-index 5: Stationary translucent architectural pedestal with individually calibrated vehicle grounding */}
      <div className="hero__car-anchor">
        {/* Pedestal stays 100% stationary throughout every model transition & environment parallax */}
        <div className="hero__plinth" aria-hidden="true">
          <div className="hero__plinth-skirt" />
          <div className="hero__plinth-ambient" />
          <div className="hero__plinth-rim" />
          <div className="hero__plinth-deck">
            <div className="hero__plinth-sheen" />
            <div className="hero__plinth-ring" />
          </div>
        </div>

        {/* Dedicated vehicle stage container (exact 1360:720 coordinate space shared by live image & WebGL shader) */}
        <div ref={carMotionRef} className="hero__car-motion">
          <div className="hero__car-stage">
            {/* Outgoing vehicle shadows smoothly attenuating during dissolve */}
            {dissolveState && (
              <div
                ref={outGroundingRef}
                className="hero__grounding-layer"
                style={{ opacity: 1 }}
                aria-hidden="true"
              >
                <VehicleGroundingLayers
                  profile={dissolveState.fromProfile}
                />
              </div>
            )}

            {/* Active / incoming vehicle tire contact shadows & subtle ambient occlusion */}
            <div
              ref={inGroundingRef}
              className="hero__grounding-layer"
              style={{ opacity: isDissolving ? 0 : 1 }}
              aria-hidden="true"
            >
              <VehicleGroundingLayers
                profile={vehicle.stageProfile}
              />
            </div>

            {/* Live vehicle image (always mounted at identical normalized coordinates; masked cleanly while shader plays) */}
            <div
              className={`hero__car-live ${isDissolving ? 'hero__car-live--masked' : ''}`}
              style={profileTransformStyle(vehicle.stageProfile)}
            >
              <VehicleImage
                src={assets.hero}
                alt={`AUVREN ${vehicle.name} ${vehicle.kind} concept in front three-quarter studio view`}
                width={1360}
                height={720}
                className="hero__car-img"
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                observeViewport={false}
                materialModelId={vehicle.id}
              />
            </div>

            {/* WebGL GLSL procedural organic noise material-dissolve canvas (zero particles/confetti/glow) */}
            {dissolveState && (
              <CarMaterialDissolve
                key={dissolveState.token}
                fromSrc={dissolveState.fromSrc}
                toSrc={dissolveState.toSrc}
                fromProfile={dissolveState.fromProfile}
                toProfile={dissolveState.toProfile}
                fromShader={dissolveState.fromShader}
                toShader={dissolveState.toShader}
                durationMs={1060}
                onProgress={handleDissolveProgress}
                onComplete={() => handleDissolveComplete(dissolveState.token)}
              />
            )}
          </div>
        </div>
      </div>

      {/* z-index 6: Ultra-sparse natural foreground drift strictly in outer margins (pointer-events: none) */}
      <HeroEnvironmentForeground
        modelId={vehicle.id}
        parallaxRef={envForegroundRef}
      />

      {/* z-index 7: Bottom editorial bar — desktop pinned corners, mobile cleanly stacked below stand */}
      <div className="hero__bottom">
        <p ref={captionRef} className="hero__caption">
          <span>{vehicle.heroCaption[0]}</span>
          <span>{vehicle.heroCaption[1]}</span>
          <span>{vehicle.heroCaption[2]}</span>
        </p>

        <div className="hero__cta-group">
          <button
            type="button"
            className={`hero__ignite liquid-glass-btn ${igniting ? 'hero__ignite--active' : ''}`}
            aria-label={`Play AUVREN ${vehicle.name} electric startup sound`}
            title={`Start AUVREN ${vehicle.name} electric motor`}
            onClick={() => triggerIgnitionPulse(vehicle.id)}
          >
            <Power size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>IGNITE</span>
          </button>

          <button
            type="button"
            className="hero__start liquid-glass-btn"
            onClick={() => {
              onStartRange(carMotionRef.current?.getBoundingClientRect() ?? null);
            }}
          >
            <span>START</span>
            <span className="hero__start-arrow" aria-hidden="true">
              <ArrowRight size={18} strokeWidth={1.7} />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
