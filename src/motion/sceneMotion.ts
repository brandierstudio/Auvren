export interface ApertureGeometry {
  x: number;
  y: number;
  radius: number;
}

/**
 * Computes the exact circular aperture origin and radius from a trigger element
 * inside the stage so every corner of ultra-wide and mobile viewports is fully covered.
 */
export function apertureGeometry(
  stage: HTMLElement,
  trigger?: HTMLElement | null,
): ApertureGeometry {
  const vw = window.innerWidth || stage.clientWidth || 1280;
  const vh = window.innerHeight || stage.clientHeight || 720;
  const b = trigger?.getBoundingClientRect();

  const x = b ? b.left + b.width / 2 : vw * 0.5;
  const y = b ? b.top + b.height / 2 : vh * 0.5;

  const radius =
    Math.max(
      Math.hypot(x, y),
      Math.hypot(vw - x, y),
      Math.hypot(x, vh - y),
      Math.hypot(vw - x, vh - y),
    ) + 12;

  return { x, y, radius };
}

export function apertureFrames(g: ApertureGeometry): Keyframe[] {
  return [
    { clipPath: `circle(0px at ${g.x}px ${g.y}px)` },
    { clipPath: `circle(${g.radius}px at ${g.x}px ${g.y}px)` },
  ];
}

/**
 * FLIP transform keyframes between two measured unclipped DOMRects.
 * Applied to a dedicated motion wrapper with transform-origin: top left.
 */
export function flipFrames(from: DOMRect, to: DOMRect): Keyframe[] {
  const dx = from.left - to.left;
  const dy = from.top - to.top;
  const sx = from.width / Math.max(1, to.width);
  const sy = from.height / Math.max(1, to.height);

  return [
    { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
    { transform: 'translate3d(0px, 0px, 0) scale(1, 1)' },
  ];
}

export const MOTION_EASE_ARRIVAL = 'cubic-bezier(0.2, 0.75, 0.2, 1)';
export const MOTION_EASE_APERTURE = 'cubic-bezier(0.2, 0.7, 0.25, 1)';
export const MOTION_EASE_UI = 'cubic-bezier(0.4, 0, 0.2, 1)';
