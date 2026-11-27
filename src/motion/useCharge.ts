import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './controller';
import { soundEngine } from '../audio/soundEngine';

interface ChargeState {
  progress: number;
  running: boolean;
  completed: boolean;
}

const CHARGE_DURATION_MS = 3200;

/**
 * Computes a realistic illustrative DC fast-charging power taper curve (10% -> 80% SoC).
 * Peaks early around 20-45% SoC and tapers smoothly as cell voltage climbs toward 80%.
 */
export function computeIllustrativeChargeKW(
  progress: number,
  peakKW: number,
): number {
  if (progress <= 0) return 0;
  if (progress < 0.14) {
    // Rapid ramp-up from handshake to peak
    const t = progress / 0.14;
    return Math.round(peakKW * (0.35 + 0.65 * t));
  }
  if (progress < 0.52) {
    // High-power plateau with gentle thermal micro-variation
    return Math.round(peakKW * (1 - (progress - 0.14) * 0.14));
  }
  // Smooth taper toward 80%
  const t = (progress - 0.52) / 0.48;
  return Math.round(peakKW * (0.945 - t * 0.48));
}

/**
 * Illustrative 10% -> 80% concept battery charging simulation.
 * Automatically resets on model/scene change, respects prefers-reduced-motion, and cleans up RAF.
 */
export function useCharge(modelId: string, active: boolean) {
  const [state, setState] = useState<ChargeState>({
    progress: 0,
    running: false,
    completed: false,
  });

  const frameRef = useRef<number>(0);

  const stop = useCallback(() => {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    soundEngine.stopChargeHum(false);
  }, []);

  useEffect(() => {
    stop();
    setState({ progress: 0, running: false, completed: false });
    return () => stop();
  }, [modelId, active, stop]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && frameRef.current) {
        stop();
        setState((prev) =>
          prev.running ? { progress: 1, running: false, completed: true } : prev,
        );
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [stop]);

  const start = useCallback(() => {
    stop();
    soundEngine.playChargeEngage();
    if (prefersReducedMotion()) {
      soundEngine.playChargeComplete();
      setState({ progress: 1, running: false, completed: true });
      return;
    }

    soundEngine.startChargeHum();
    const t0 = performance.now();
    setState({ progress: 0, running: true, completed: false });

    const tick = (now: number) => {
      const elapsed = now - t0;
      const raw = Math.min(1, elapsed / CHARGE_DURATION_MS);
      const eased = 1 - Math.pow(1 - raw, 1.45);
      const done = raw >= 1;

      if (done) {
        soundEngine.stopChargeHum(true);
      } else {
        soundEngine.updateChargeProgress(eased);
      }

      setState({
        progress: done ? 1 : eased,
        running: !done,
        completed: done,
      });

      if (!done) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        frameRef.current = 0;
      }
    };

    frameRef.current = requestAnimationFrame(tick);
  }, [stop]);

  const reset = useCallback(() => {
    stop();
    setState({ progress: 0, running: false, completed: false });
  }, [stop]);

  const percent = Math.round(10 + 70 * state.progress);

  return {
    progress: state.progress,
    running: state.running,
    completed: state.completed,
    percent,
    start,
    reset,
  };
}
