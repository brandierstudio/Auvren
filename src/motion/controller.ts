/**
 * Abortable Web Animations API helper and last-request-wins async coordinator.
 * Keeps persistent final visual state owned by React/CSS rather than retained fill animations.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function animateAbortable(
  el: Element,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }

  if (typeof el.animate !== 'function') {
    return Promise.resolve();
  }

  const animation = el.animate(frames, options);
  const cancel = () => {
    try {
      animation.cancel();
    } catch {
      // Ignore already-cancelled animations
    }
  };

  signal.addEventListener('abort', cancel, { once: true });

  const keepFill = options.fill === 'forwards' || options.fill === 'both';

  return animation.finished
    .then(() => undefined)
    .finally(() => {
      signal.removeEventListener('abort', cancel);
      if (!keepFill || signal.aborted) {
        cancel();
      }
    });
}

export class LatestRequest {
  private token = 0;
  private active?: AbortController;

  async run(
    work: (signal: AbortSignal, isCurrent: () => boolean) => Promise<void>,
    onError?: (error: unknown) => void,
  ): Promise<void> {
    this.active?.abort();
    const controller = new AbortController();
    this.active = controller;
    const id = ++this.token;
    const isCurrent = () => id === this.token && !controller.signal.aborted;

    try {
      await work(controller.signal, isCurrent);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (isCurrent() && onError) {
        onError(error);
      }
    } finally {
      if (this.active === controller) {
        this.active = undefined;
      }
    }
  }

  cancel(): void {
    ++this.token;
    this.active?.abort();
    this.active = undefined;
  }
}
