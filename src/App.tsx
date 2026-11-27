/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SCENES,
  VEHICLE_MAP,
  type ModelId,
  type Scene,
} from './data/vehicles';
import {
  LAUNCH_SHOWROOM_BG,
  VEHICLE_ASSETS,
  preloadImage,
  preloadModelCriticalAssets,
} from './assets/manifest';
import { Navigation } from './components/Navigation';
import { ModelRail } from './components/ModelRail';
import { IntroSplash } from './components/IntroSplash';
import { VehicleMaterialDefs } from './components/VehicleMaterialDefs';
import { HeroScene } from './scenes/Hero';
import { RangeScene } from './scenes/Range';
import { BatteryScene } from './scenes/Battery';
import { BodyScene } from './scenes/Body';
import { InteriorScene } from './scenes/Interior';
import { LaunchScene } from './scenes/Launch';
import {
  LatestRequest,
  animateAbortable,
  prefersReducedMotion,
} from './motion/controller';
import {
  apertureFrames,
  apertureGeometry,
  MOTION_EASE_APERTURE,
  type ApertureGeometry,
} from './motion/sceneMotion';
import { soundEngine } from './audio/soundEngine';

function isModelId(value: string): value is ModelId {
  return value in VEHICLE_MAP;
}

function isScene(value: string): value is Scene {
  return (SCENES as readonly string[]).includes(value);
}

function parseHashState(): { modelId: ModelId; scene: Scene } {
  if (typeof window === 'undefined') {
    return { modelId: 'luma', scene: 'hero' };
  }
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!raw) return { modelId: 'luma', scene: 'hero' };
  const [m, s] = raw.split('/');
  return {
    modelId: m && isModelId(m) ? m : 'luma',
    scene: s && isScene(s) ? s : 'hero',
  };
}

interface ApertureOverlayState {
  modelId: ModelId;
  geometry: ApertureGeometry;
}

export default function App() {
  const initial = parseHashState();

  const [modelId, setModelId] = useState<ModelId>(initial.modelId);
  const [scene, setScene] = useState<Scene>(initial.scene);
  const [routeIndex, setRouteIndex] = useState<number>(0);
  const [railOpen, setRailOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    soundEngine.isEnabled(),
  );
  const [introDone, setIntroDone] = useState<boolean>(false);
  const [pendingModel, setPendingModel] = useState<ModelId | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flipFromRect, setFlipFromRect] = useState<DOMRect | null>(null);
  const [apertureOverlay, setApertureOverlay] =
    useState<ApertureOverlayState | null>(null);
  const [arrivedFromAperture, setArrivedFromAperture] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const apertureOverlayRef = useRef<HTMLDivElement>(null);
  const apertureRingRef = useRef<SVGCircleElement>(null);
  const sharedCarElRef = useRef<HTMLElement | null>(null);
  const hasPlayedLandingIgnitionRef = useRef<boolean>(false);

  const controllerRef = useRef<LatestRequest | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new LatestRequest();
  }

  const vehicle = VEHICLE_MAP[modelId];
  const assets = VEHICLE_ASSETS[modelId];
  const isDarkScene = scene === 'body' || scene === 'interior';

  // Unlock Web Audio cleanly on first user interaction and sync toggle state
  useEffect(() => {
    const unsub = soundEngine.subscribe(() => {
      setSoundEnabled(soundEngine.isEnabled());
    });
    const unlockOnce = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      const hitControl = Boolean(
        target?.closest('.sound-toggle, .hero__ignite, .model-rail__item'),
      );
      soundEngine.unlock(hitControl);
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      unsub();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Adapt continuous ambient studio acoustics to the active scene and vehicle
  useEffect(() => {
    soundEngine.setSceneAmbience(scene, modelId);
  }, [scene, modelId]);

  // Cleanup active async animations/requests on unmount
  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      controller?.cancel();
      soundEngine.stopChargeHum(false);
    };
  }, []);

  // Sync URL hash without adding noisy history entries on initial mount
  useEffect(() => {
    const targetHash = `#${modelId}/${scene}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [modelId, scene]);

  // Support browser back/forward navigation cleanly
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashState();
      controllerRef.current?.cancel();
      setApertureOverlay(null);
      setFlipFromRect(null);
      setModelId(parsed.modelId);
      setScene(parsed.scene);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // High-resolution assets per section are triggered on-demand via IntersectionObserver in VehicleImage

  // Cancel any in-flight aperture overlay cleanly if viewport resizes dramatically
  useEffect(() => {
    if (!apertureOverlay) return;
    const onResize = () => {
      controllerRef.current?.cancel();
      setApertureOverlay(null);
      setScene('body');
    };
    window.addEventListener('resize', onResize, { once: true });
    return () => window.removeEventListener('resize', onResize);
  }, [apertureOverlay]);

  const registerCarRef = useCallback((el: HTMLElement | null) => {
    sharedCarElRef.current = el;
  }, []);

  const openRail = useCallback(() => {
    soundEngine.playDrawerToggle(true);
    setRailOpen(true);
  }, []);

  const closeRail = useCallback(() => {
    soundEngine.playDrawerToggle(false);
    setRailOpen(false);
    window.setTimeout(() => {
      menuButtonRef.current?.focus();
    }, 40);
  }, []);

  const navigateToScene = useCallback(
    (targetScene: Scene, options?: { triggerEl?: HTMLElement | null; fromCarRect?: DOMRect | null }) => {
      if (targetScene === scene && !apertureOverlay) return;

      const controller = controllerRef.current;
      if (!controller) return;

      setLoadError(null);
      const currentModel = modelId;
      const targetAssets = VEHICLE_ASSETS[currentModel];
      const reduced = prefersReducedMotion();

      // Determine essential asset for target scene
      const requiredUrls: string[] = [];
      if (targetScene === 'hero') {
        requiredUrls.push(targetAssets.hero, targetAssets.env);
      } else if (targetScene === 'range') {
        requiredUrls.push(targetAssets.hero);
      } else if (targetScene === 'launch') {
        requiredUrls.push(targetAssets.hero, LAUNCH_SHOWROOM_BG);
      } else if (targetScene === 'battery') {
        requiredUrls.push(targetAssets.nose);
      } else if (targetScene === 'body') {
        requiredUrls.push(targetAssets.frontDark, targetAssets.frontLit);
      } else if (targetScene === 'interior') {
        requiredUrls.push(targetAssets.cabin);
      }

      const isApertureTransition =
        scene === 'battery' && targetScene === 'body' && !reduced;

      const isHeroRangePair =
        (scene === 'hero' && targetScene === 'range') ||
        (scene === 'range' && targetScene === 'hero');

      const capturedCarRect =
        options?.fromCarRect ??
        (isHeroRangePair && sharedCarElRef.current
          ? sharedCarElRef.current.getBoundingClientRect()
          : null);

      if (isApertureTransition) {
        soundEngine.playApertureReveal();
      } else if (scene === 'hero' && targetScene === 'range') {
        soundEngine.playStartTransition();
      } else if (targetScene === 'range' || scene === 'range') {
        const enteringForward = SCENES.indexOf(targetScene) >= SCENES.indexOf(scene);
        soundEngine.playRangeWindGust(enteringForward ? 'forward' : 'backward', 0.82);
        soundEngine.playNavTick();
      } else {
        soundEngine.playNavTick();
      }

      void controller.run(
        async (signal, isCurrent) => {
          const loadingTimer = window.setTimeout(() => {
            if (isCurrent()) setIsLoading(true);
          }, 160);

          try {
            await Promise.all(
              requiredUrls.map((url) => preloadImage(url, signal)),
            );
          } finally {
            window.clearTimeout(loadingTimer);
            if (isCurrent()) setIsLoading(false);
          }

          if (!isCurrent()) return;

          // Circular black aperture expanding from hotspot (Battery -> Body)
          if (isApertureTransition && stageRef.current) {
            const resolvedTrigger =
              options?.triggerEl ??
              document.querySelector<HTMLElement>('.battery__hotspot');
            const geometry = apertureGeometry(
              stageRef.current,
              resolvedTrigger,
            );
            setFlipFromRect(null);
            setArrivedFromAperture(true);
            setApertureOverlay({ modelId: currentModel, geometry });

            // Wait two animation frames so overlay DOM & SVG circle mount cleanly
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
            if (!isCurrent()) {
              setApertureOverlay(null);
              return;
            }

            const overlayEl = apertureOverlayRef.current;
            const ringEl = apertureRingRef.current;

            if (overlayEl) {
              const animTasks: Promise<void>[] = [
                animateAbortable(
                  overlayEl,
                  apertureFrames(geometry),
                  {
                    duration: 560,
                    easing: MOTION_EASE_APERTURE,
                    fill: 'forwards',
                  },
                  signal,
                ),
              ];

              if (ringEl) {
                animTasks.push(
                  animateAbortable(
                    ringEl,
                    [
                      { r: '24px', opacity: 0.95 } as unknown as Keyframe,
                      { r: `${geometry.radius}px`, opacity: 0.2 } as unknown as Keyframe,
                    ],
                    {
                      duration: 560,
                      easing: MOTION_EASE_APERTURE,
                    },
                    signal,
                  ).catch(() => undefined),
                );
              }

              try {
                await Promise.all(animTasks);
                if (isCurrent()) {
                  // Lock overlay fully open across viewport so Charge screen can NEVER flash through
                  overlayEl.style.clipPath = 'none';
                  window.scrollTo(0, 0);
                  setScene('body');
                  // Wait 2 painted frames so live BodyScene is fully composited underneath before lifting overlay
                  await new Promise<void>((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
                  );
                }
              } finally {
                setApertureOverlay(null);
              }
              return;
            }
          }

          // Hero <-> Range shared-car FLIP transfer
          setApertureOverlay(null);
          setArrivedFromAperture(false);
          if (isHeroRangePair && capturedCarRect && !reduced) {
            setFlipFromRect(capturedCarRect);
            setScene(targetScene);
            return;
          }

          // Bespoke directional cinema choreography per section transition
          const fromIdx = SCENES.indexOf(scene);
          const toIdx = SCENES.indexOf(targetScene);
          const goingForward = toIdx >= fromIdx;
          const isBodyInteriorPair =
            (scene === 'body' && targetScene === 'interior') ||
            (scene === 'interior' && targetScene === 'body');
          const isInteriorLaunchPair =
            (scene === 'interior' && targetScene === 'launch') ||
            (scene === 'launch' && targetScene === 'interior');

          setFlipFromRect(null);
          setScene(targetScene);

          if (!reduced && viewportRef.current) {
            let frames: Keyframe[];
            let duration = 520;

            if (isBodyInteriorPair) {
              // Vertical camera pitch between frontal headlights and top-down architectural cabin
              frames = [
                {
                  opacity: 0.15,
                  transform: `translate3d(0, ${goingForward ? '34px' : '-34px'}, 0) scale(0.986)`,
                },
                {
                  opacity: 1,
                  transform: 'translate3d(0, 0, 0) scale(1)',
                },
              ];
              duration = 620;
            } else if (isInteriorLaunchPair) {
              // Deep architectural zoom settle between Interior and Launch plinth
              frames = [
                {
                  opacity: 0.15,
                  transform: `translate3d(0, ${goingForward ? '22px' : '-22px'}, 0) scale(${goingForward ? 0.962 : 1.03})`,
                },
                {
                  opacity: 1,
                  transform: 'translate3d(0, 0, 0) scale(1)',
                },
              ];
              duration = 640;
            } else {
              // Fluid lateral showroom camera pan (Range <-> Battery or direct nav jumps)
              frames = [
                {
                  opacity: 0.18,
                  transform: `translate3d(${goingForward ? '40px' : '-40px'}, 0, 0) scale(0.988)`,
                },
                {
                  opacity: 1,
                  transform: 'translate3d(0, 0, 0) scale(1)',
                },
              ];
              duration = 560;
            }

            void animateAbortable(
              viewportRef.current,
              frames,
              { duration, easing: 'cubic-bezier(0.18, 0.84, 0.22, 1)' },
              signal,
            ).catch(() => undefined);
          }
        },
        () => {
          setIsLoading(false);
          setApertureOverlay(null);
          setLoadError(
            `Unable to load visuals for AUVREN ${VEHICLE_MAP[currentModel].name}. Please try again.`,
          );
        },
      );
    },
    [modelId, scene, apertureOverlay],
  );

  // Atomic last-request-wins model swap: preloads hero & thumb before committing
  const handleSelectModel = useCallback(
    (nextModel: ModelId) => {
      if (nextModel === modelId && scene === 'hero') {
        closeRail();
        return;
      }

      const controller = controllerRef.current;
      if (!controller) return;

      setLoadError(null);
      setPendingModel(nextModel);

      void controller.run(
        async (signal, isCurrent) => {
          const loadingTimer = window.setTimeout(() => {
            if (isCurrent()) setIsLoading(true);
          }, 150);

          try {
            await preloadModelCriticalAssets(nextModel, signal);
          } finally {
            window.clearTimeout(loadingTimer);
            if (isCurrent()) setIsLoading(false);
          }

          if (!isCurrent()) return;

          setApertureOverlay(null);
          setFlipFromRect(null);
          setModelId(nextModel);
          setScene('hero');
          setRouteIndex(0);
          setPendingModel(null);
          setRailOpen(false);
        },
        () => {
          setIsLoading(false);
          setPendingModel(null);
          setLoadError(
            `Could not load AUVREN ${VEHICLE_MAP[nextModel].name} assets. Keeping current vehicle.`,
          );
        },
      );
    },
    [modelId, scene, closeRail],
  );

  // Optional Left/Right keyboard scene stepping when focus isn't inside an interactive widget or open modal
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (railOpen) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.isContentEditable)
      ) {
        return;
      }

      const idx = SCENES.indexOf(scene);
      if (event.key === 'ArrowRight' && idx < SCENES.length - 1) {
        event.preventDefault();
        navigateToScene(SCENES[idx + 1]);
      } else if (event.key === 'ArrowLeft' && idx > 0) {
        event.preventDefault();
        navigateToScene(SCENES[idx - 1]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene, railOpen, navigateToScene]);

  const stageStyle = {
    '--accent': vehicle.accent,
    '--tint': vehicle.tint,
    '--accent-ink': vehicle.accentInk,
    '--route-ink': vehicle.routeStroke,
    '--studio-glow': vehicle.studioGlow,
  } as React.CSSProperties;

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
    if (scene === 'hero' && !hasPlayedLandingIgnitionRef.current) {
      hasPlayedLandingIgnitionRef.current = true;
      soundEngine.playLandingIgnition(modelId);
    }
  }, [scene, modelId]);

  return (
    <div
      ref={stageRef}
      className={`stage ${isDarkScene ? 'stage--dark' : ''}`}
      style={stageStyle}
    >
      <VehicleMaterialDefs />
      {!introDone && <IntroSplash onComplete={handleIntroComplete} />}
      {isLoading && (
        <div className="stage__loading" aria-hidden="true">
          <div className="stage__loading-bar" />
        </div>
      )}

      {loadError && (
        <div className="stage__error" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="stage__error-btn"
            onClick={() => setLoadError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <Navigation
        vehicle={vehicle}
        activeScene={scene}
        railOpen={railOpen}
        soundEnabled={soundEnabled}
        introActive={!introDone}
        onToggleRail={() => (railOpen ? closeRail() : openRail())}
        onToggleSound={() => soundEngine.toggle()}
        onSelectScene={(nextScene) => navigateToScene(nextScene)}
        menuButtonRef={menuButtonRef}
      />

      <ModelRail
        open={railOpen}
        selectedModel={modelId}
        pendingModel={pendingModel}
        onSelectModel={handleSelectModel}
        onClose={closeRail}
        onReturnHero={() => navigateToScene('hero')}
      />

      <main ref={viewportRef} className="stage__viewport">
        {scene === 'hero' && (
          <HeroScene
            vehicle={vehicle}
            assets={assets}
            incomingFromRect={flipFromRect}
            onStartRange={(carRect) =>
              navigateToScene('range', { fromCarRect: carRect })
            }
            onRegisterCarRef={registerCarRef}
          />
        )}

        {scene === 'range' && (
          <RangeScene
            vehicle={vehicle}
            assets={assets}
            routeIndex={routeIndex}
            incomingFromRect={flipFromRect}
            onSelectRoute={setRouteIndex}
            onNextBattery={() => navigateToScene('battery')}
            onRegisterCarRef={registerCarRef}
          />
        )}

        {scene === 'battery' && (
          <BatteryScene
            vehicle={vehicle}
            assets={assets}
            isActive={scene === 'battery'}
            onRevealBody={(triggerEl) =>
              navigateToScene('body', { triggerEl })
            }
          />
        )}

        {scene === 'body' && (
          <BodyScene
            vehicle={vehicle}
            assets={assets}
            fromAperture={arrivedFromAperture}
            onExploreInterior={() => navigateToScene('interior')}
          />
        )}

        {scene === 'interior' && (
          <InteriorScene
            vehicle={vehicle}
            assets={assets}
            onDiscoverLaunch={() => navigateToScene('launch')}
          />
        )}

        {scene === 'launch' && (
          <LaunchScene
            vehicle={vehicle}
            assets={assets}
            onExploreLineup={openRail}
          />
        )}
      </main>

      {/* Circular expanding black aperture overlay (Battery -> Body, matches Reference Frames 08-09) */}
      {apertureOverlay && (
        <>
          <div
            ref={apertureOverlayRef}
            className="stage__overlay"
            aria-hidden="true"
            style={{
              clipPath: `circle(0px at ${apertureOverlay.geometry.x}px ${apertureOverlay.geometry.y}px)`,
            }}
          >
            <BodyScene
              vehicle={VEHICLE_MAP[apertureOverlay.modelId]}
              assets={VEHICLE_ASSETS[apertureOverlay.modelId]}
              isOverlayPreview
              onExploreInterior={() => undefined}
            />
          </div>

          <svg className="stage__aperture-ring" aria-hidden="true">
            <circle
              ref={apertureRingRef}
              cx={apertureOverlay.geometry.x}
              cy={apertureOverlay.geometry.y}
              r={24}
              fill="none"
              stroke={VEHICLE_MAP[apertureOverlay.modelId].accent}
              strokeWidth="2.5"
            />
          </svg>
        </>
      )}

      {/* Discreet required concept disclaimer */}
      <footer className="concept-notice" aria-label="Concept disclosure">
        Fictional concept · Illustrative specifications
      </footer>
    </div>
  );
}
