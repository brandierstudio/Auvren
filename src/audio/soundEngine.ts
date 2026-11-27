import type { ModelId, Scene } from '../data/vehicles';

interface IgnitionProfile {
  /** Warm sub-bass body fundamental (Hz) */
  subHz: number;
  /** Peak resonant intake swell center (Hz) */
  swellPeakHz: number;
  /** Idle settle cutoff (Hz) */
  settleHz: number;
  /** Subtle chest thump gain */
  subGain: number;
  /** Velvet acoustic breath gain */
  airGain: number;
  /** Duration in seconds */
  duration: number;
}

const IGNITION_PROFILES: Record<ModelId, IgnitionProfile> = {
  luma: { subHz: 56, swellPeakHz: 260, settleHz: 115, subGain: 0.18, airGain: 0.16, duration: 1.05 },
  velo: { subHz: 62, swellPeakHz: 340, settleHz: 135, subGain: 0.22, airGain: 0.2, duration: 1.15 },
  tera: { subHz: 48, swellPeakHz: 240, settleHz: 105, subGain: 0.24, airGain: 0.18, duration: 1.2 },
  nova: { subHz: 66, swellPeakHz: 310, settleHz: 125, subGain: 0.16, airGain: 0.15, duration: 0.98 },
  aero: { subHz: 58, swellPeakHz: 300, settleHz: 120, subGain: 0.2, airGain: 0.18, duration: 1.1 },
};

const MODEL_CLICK_RESONANCE: Record<ModelId, { detentHz: number; bodyHz: number }> = {
  luma: { detentHz: 1220, bodyHz: 118 },
  velo: { detentHz: 1380, bodyHz: 132 },
  tera: { detentHz: 1040, bodyHz: 96 },
  nova: { detentHz: 1460, bodyHz: 142 },
  aero: { detentHz: 1280, bodyHz: 124 },
};

interface ActiveChargeHum {
  fundamentalOsc: OscillatorNode;
  fifthOsc: OscillatorNode;
  octaveOsc: OscillatorNode;
  filter: BiquadFilterNode;
  masterEnv: GainNode;
  cleanupTimer: number | null;
}

/**
 * Refined luxury cockpit acoustic engine for AUVREN.
 * - High-fidelity multi-layered EV ignition signature on landing -> Hero entry & IGNITE control
 * - Pre-cached ultra-low-latency mechanical detent clicks for ModelRail vehicle switching & controls
 * - Subtle pitch-rising high-voltage electric charging hum synchronized with BatteryScene progress
 * - Clean browser autoplay-gate handling & guaranteed node teardown
 */
class AuvrenSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseCache: AudioBuffer | null = null;
  private tactileImpulseCache: AudioBuffer | null = null;
  private activeChargeHum: ActiveChargeHum | null = null;
  private pendingLandingIgnition: ModelId | null = null;
  private lastIgnitionAt = 0;

  private enabled = true;
  private unlocked = false;
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  private getPinkNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseCache && this.noiseCache.sampleRate === ctx.sampleRate) {
      return this.noiseCache;
    }
    const seconds = 1.8;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
      b6 = white * 0.115926;
    }

    this.noiseCache = buffer;
    return buffer;
  }

  /** Pre-cached ultra-short damped impulse buffer for zero-allocation low-latency tactile clicks */
  private getTactileImpulse(ctx: AudioContext): AudioBuffer {
    if (
      this.tactileImpulseCache &&
      this.tactileImpulseCache.sampleRate === ctx.sampleRate
    ) {
      return this.tactileImpulseCache;
    }
    const durationSec = 0.018;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, 5.2);
      // Slight deterministic crisp transient at sample 0..6 for tight mechanical snap
      const snap = i < 6 ? Math.sin((i / 6) * Math.PI) * 0.75 : 0;
      data[i] = Math.max(-1, Math.min(1, (Math.random() * 2 - 1) * env + snap * env));
    }
    this.tactileImpulseCache = buffer;
    return buffer;
  }

  /** Helper: play a single crisp, low-latency luxury mechanical switch detent */
  private triggerMechanicalDetent(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freqHz: number,
    gainPeak: number,
    q = 1.25,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getTactileImpulse(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqHz, time);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainPeak, time + 0.0014);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.017);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + 0.02);
  }

  /** Helper: play a warm, heavily low-passed damped body thump (physical weight, zero shrillness) */
  private triggerWarmThump(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    fromHz: number,
    toHz: number,
    durationSec: number,
    gainPeak: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(fromHz, time);
    osc.frequency.exponentialRampToValueAtTime(toHz, time + durationSec);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.max(240, fromHz * 1.9), time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainPeak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + durationSec);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + durationSec + 0.015);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx({ latencyHint: 'interactive' });
      const master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      // Warm tactile buffer immediately so first click has zero allocation latency
      this.getTactileImpulse(ctx);
    }
    return this.ctx;
  }

  unlock(skipPendingIgnition = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (skipPendingIgnition) {
      this.pendingLandingIgnition = null;
    }

    const flushPending = () => {
      this.unlocked = true;
      this.emit();
      if (this.pendingLandingIgnition && this.enabled) {
        const pendingModel = this.pendingLandingIgnition;
        this.pendingLandingIgnition = null;
        this.renderLandingIgnition(pendingModel);
      }
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(flushPending).catch(() => undefined);
    } else if (!this.unlocked || this.pendingLandingIgnition) {
      flushPending();
    }
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.unlock();
    } else {
      this.pendingLandingIgnition = null;
      this.stopChargeHum(false);
    }
    this.emit();
  }

  toggle(): boolean {
    const next = !this.enabled;
    this.setEnabled(next);
    if (next) {
      this.playNavTick();
    }
    return next;
  }

  private ensurePlayable(): boolean {
    if (!this.enabled) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        this.unlocked = true;
        this.emit();
      }).catch(() => undefined);
    } else {
      this.unlocked = true;
    }
    return true;
  }

  /**
   * High-fidelity luxury EV ignition signature played once when entering Hero from the landing screen.
   * Respects browser autoplay gates: plays immediately if AudioContext is running, otherwise arms
   * seamless one-shot playback on the first user gesture on Hero.
   */
  playLandingIgnition(modelId: ModelId): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (ctx.state === 'running') {
      this.unlocked = true;
      this.pendingLandingIgnition = null;
      this.renderLandingIgnition(modelId);
      return;
    }

    // Attempt autoplay resume; if browser requires a gesture, keep pendingLandingIgnition armed
    this.pendingLandingIgnition = modelId;
    void ctx.resume().then(() => {
      if (ctx.state === 'running' && this.pendingLandingIgnition && this.enabled) {
        const pending = this.pendingLandingIgnition;
        this.pendingLandingIgnition = null;
        this.unlocked = true;
        this.emit();
        this.renderLandingIgnition(pending);
      }
    }).catch(() => undefined);
  }

  /**
   * Multi-layered cinema-grade EV startup synthesis for first Hero arrival:
   * 1) Precision cabin relay onset
   * 2) Deep warm sub-bass chassis wake fundamental (<100Hz)
   * 3) Lush filtered electric powertrain harmonic chord (root + fifth + warm octave)
   * 4) Velvety aerodynamic intake breath
   */
  private renderLandingIgnition(modelId: ModelId): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastIgnitionAt < 400) return;
    this.lastIgnitionAt = nowMs;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;
    const p = IGNITION_PROFILES[modelId];

    // 1) Tactile luxury cockpit relay click at onset
    this.triggerMechanicalDetent(ctx, dest, now, 980, 0.085, 1.15);

    const startT = now + 0.035;
    const peakT = startT + 0.36;
    const endT = startT + p.duration + 0.38;

    // 2) Deep physical sub-bass chassis pulse
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(p.subHz * 0.72, startT);
    sub.frequency.exponentialRampToValueAtTime(p.subHz * 1.24, peakT);
    sub.frequency.exponentialRampToValueAtTime(p.subHz * 0.88, endT);

    const subEnv = ctx.createGain();
    subEnv.gain.setValueAtTime(0.0001, startT);
    subEnv.gain.linearRampToValueAtTime(p.subGain * 0.95, startT + 0.22);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, endT);

    sub.connect(subEnv);
    subEnv.connect(dest);
    sub.start(startT);
    sub.stop(endT + 0.04);

    // 3) Warm harmonic electric powertrain swell (root + fifth + octave through sweeping LPF)
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.Q.value = 1.6;
    chordFilter.frequency.setValueAtTime(160, startT);
    chordFilter.frequency.exponentialRampToValueAtTime(p.swellPeakHz * 1.95, peakT + 0.08);
    chordFilter.frequency.exponentialRampToValueAtTime(p.settleHz * 1.35, endT);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, startT);
    chordGain.gain.linearRampToValueAtTime(0.085, startT + 0.28);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, endT);

    chordFilter.connect(chordGain);
    chordGain.connect(dest);

    const baseHz = p.subHz * 2.0; // Warm low-mid fundamental (96–132 Hz)
    const harmonicRatios = [
      { ratio: 1.0, type: 'sine' as OscillatorType, level: 0.55 },
      { ratio: 1.5, type: 'triangle' as OscillatorType, level: 0.30 },
      { ratio: 2.0, type: 'sine' as OscillatorType, level: 0.18 },
    ];

    for (const h of harmonicRatios) {
      const osc = ctx.createOscillator();
      osc.type = h.type;
      osc.frequency.setValueAtTime(baseHz * h.ratio * 0.86, startT);
      osc.frequency.exponentialRampToValueAtTime(baseHz * h.ratio * 1.14, peakT + 0.05);
      osc.frequency.exponentialRampToValueAtTime(baseHz * h.ratio * 1.0, endT);

      const g = ctx.createGain();
      g.gain.value = h.level;
      osc.connect(g);
      g.connect(chordFilter);
      osc.start(startT);
      osc.stop(endT + 0.04);
    }

    // 4) Velvety filtered aerodynamic breath
    const breath = ctx.createBufferSource();
    breath.buffer = this.getPinkNoise(ctx);

    const airLp = ctx.createBiquadFilter();
    airLp.type = 'lowpass';
    airLp.Q.value = 1.5;
    airLp.frequency.setValueAtTime(120, startT);
    airLp.frequency.exponentialRampToValueAtTime(p.swellPeakHz * 1.15, peakT);
    airLp.frequency.exponentialRampToValueAtTime(p.settleHz, endT);

    const airEnv = ctx.createGain();
    airEnv.gain.setValueAtTime(0.0001, startT);
    airEnv.gain.linearRampToValueAtTime(p.airGain * 0.82, startT + 0.22);
    airEnv.gain.exponentialRampToValueAtTime(0.0001, endT);

    breath.connect(airLp);
    airLp.connect(airEnv);
    airEnv.connect(dest);
    breath.start(startT);
    breath.stop(endT + 0.04);
  }

  /** Crisp milled-aluminum tactile micro-detent for navigation, drive modes, routes, and tabs */
  playNavTick(): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    this.triggerMechanicalDetent(this.ctx, this.masterGain, this.ctx.currentTime, 1180, 0.068, 1.25);
  }

  /**
   * Low-latency tactile click for ModelRail vehicle switching.
   * Uses pre-cached impulse buffer scheduled immediately at ctx.currentTime (<5ms latency).
   */
  playModelRailClick(modelId: ModelId): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    this.pendingLandingIgnition = null;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;
    const tuning = MODEL_CLICK_RESONANCE[modelId];

    // Instant crisp precision rotary-dial detent
    this.triggerMechanicalDetent(ctx, dest, now, tuning.detentHz, 0.095, 1.45);
    // Subtle micro-weighted damped body tick 2ms later for luxury switch feel
    this.triggerWarmThump(ctx, dest, now + 0.002, tuning.bodyHz, tuning.bodyHz * 0.56, 0.045, 0.048);
  }

  /** Weighted brushed-metal latch click for model selector drawer open/close */
  playDrawerToggle(opening: boolean): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.triggerMechanicalDetent(
      this.ctx,
      this.masterGain,
      now,
      opening ? 940 : 720,
      0.075,
      1.1,
    );
    this.triggerWarmThump(
      this.ctx,
      this.masterGain,
      now + 0.004,
      opening ? 112 : 96,
      opening ? 76 : 58,
      0.065,
      0.045,
    );
  }

  /** Substantive luxury dial detent when switching AUVREN vehicles */
  playModelSelect(modelId: ModelId): void {
    this.playModelRailClick(modelId);
  }

  /** Hero START button: crisp switch release + brief velvety airflow glide */
  playStartTransition(): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    this.pendingLandingIgnition = null;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    this.triggerMechanicalDetent(ctx, dest, now, 1020, 0.085, 1.15);

    const breath = ctx.createBufferSource();
    breath.buffer = this.getPinkNoise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(210, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.11);
    lp.frequency.exponentialRampToValueAtTime(150, now + 0.28);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065, now + 0.07);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    breath.connect(lp);
    lp.connect(env);
    env.connect(dest);
    breath.start(now);
    breath.stop(now + 0.31);
  }

  /**
   * Battery "Start charging / Replay charge" button & interactive battery capsule:
   * Heavy magnetic CCS charging connector lock (crisp contact + deep solid latch thump).
   */
  playChargeEngage(): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    // 1) Initial connector seat contact
    this.triggerMechanicalDetent(ctx, dest, now, 1340, 0.08, 1.35);
    // 2) Secondary solid magnetic latch lock 38ms later
    this.triggerMechanicalDetent(ctx, dest, now + 0.038, 760, 0.075, 1.0);
    this.triggerWarmThump(ctx, dest, now + 0.036, 132, 58, 0.095, 0.095);
  }

  /**
   * Subtle high-voltage electric charging hum that climbs smoothly in pitch
   * as BatteryScene charge progress rises from 10% to 80%.
   */
  startChargeHum(): void {
    this.stopChargeHum(false);
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;

    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    const baseHz = 92;

    const fundamentalOsc = ctx.createOscillator();
    fundamentalOsc.type = 'sine';
    fundamentalOsc.frequency.setValueAtTime(baseHz, now);

    const fifthOsc = ctx.createOscillator();
    fifthOsc.type = 'sine';
    fifthOsc.frequency.setValueAtTime(baseHz * 1.5, now);

    const octaveOsc = ctx.createOscillator();
    octaveOsc.type = 'triangle';
    octaveOsc.frequency.setValueAtTime(baseHz * 2.0, now);

    const fundGain = ctx.createGain();
    fundGain.gain.value = 0.62;

    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.26;

    const octaveGain = ctx.createGain();
    octaveGain.gain.value = 0.14;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(260, now);

    const masterEnv = ctx.createGain();
    masterEnv.gain.setValueAtTime(0.0001, now);
    masterEnv.gain.linearRampToValueAtTime(0.052, now + 0.24);

    fundamentalOsc.connect(fundGain);
    fifthOsc.connect(fifthGain);
    octaveOsc.connect(octaveGain);

    fundGain.connect(filter);
    fifthGain.connect(filter);
    octaveGain.connect(filter);

    filter.connect(masterEnv);
    masterEnv.connect(dest);

    fundamentalOsc.start(now);
    fifthOsc.start(now);
    octaveOsc.start(now);

    this.activeChargeHum = {
      fundamentalOsc,
      fifthOsc,
      octaveOsc,
      filter,
      masterEnv,
      cleanupTimer: null,
    };
  }

  /**
   * Smoothly sweeps the active electric charging hum upward in pitch & harmonic warmth
   * in sync with normalized charge progress (0..1).
   */
  updateChargeProgress(progress: number): void {
    const hum = this.activeChargeHum;
    if (!hum || !this.ctx || !this.enabled) return;

    const clamped = Math.max(0, Math.min(1, progress));
    const now = this.ctx.currentTime;
    const smoothTime = 0.045;

    // Gentle upward pitch climb: 92 Hz -> 196 Hz (one+ octave of clean luxury inverter energy)
    const targetFundHz = 92 + clamped * 104;
    const targetCutoffHz = 260 + clamped * 440;
    // Slight subtle energy swell mid-charge tapering gently near 80%
    const targetGain = 0.048 + Math.sin(clamped * Math.PI) * 0.014;

    hum.fundamentalOsc.frequency.setTargetAtTime(targetFundHz, now, smoothTime);
    hum.fifthOsc.frequency.setTargetAtTime(targetFundHz * 1.5, now, smoothTime);
    hum.octaveOsc.frequency.setTargetAtTime(targetFundHz * 2.0, now, smoothTime);
    hum.filter.frequency.setTargetAtTime(targetCutoffHz, now, smoothTime);
    hum.masterEnv.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  /** Cleanly fades out and disposes the active electric charging hum */
  stopChargeHum(playCompleteChime = false): void {
    const hum = this.activeChargeHum;
    this.activeChargeHum = null;

    if (hum) {
      if (hum.cleanupTimer !== null) {
        window.clearTimeout(hum.cleanupTimer);
      }

      if (this.ctx) {
        const now = this.ctx.currentTime;
        const releaseSec = 0.24;
        try {
          hum.masterEnv.gain.cancelScheduledValues(now);
          hum.masterEnv.gain.setValueAtTime(
            Math.max(0.0001, hum.masterEnv.gain.value),
            now,
          );
          hum.masterEnv.gain.exponentialRampToValueAtTime(0.0001, now + releaseSec);

          const stopAt = now + releaseSec + 0.03;
          hum.fundamentalOsc.stop(stopAt);
          hum.fifthOsc.stop(stopAt);
          hum.octaveOsc.stop(stopAt);
        } catch {
          // Ignore already-stopped oscillators
        }
      }
    }

    if (playCompleteChime) {
      this.playChargeComplete();
    }
  }

  /**
   * Subtle luxury muted harmonic double-tap when simulated charge hits 80%.
   * Warm low-mid filtered acoustic wood/glass tone — zero shrill high-pitched beep.
   */
  playChargeComplete(): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    const notes = [
      { t: 0, freq: 293.66, peak: 0.05 }, // D4 warm muted
      { t: 0.085, freq: 392.0, peak: 0.058 }, // G4 warm muted
    ];

    for (const n of notes) {
      const t0 = now + n.t;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, t0);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(640, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(n.peak, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);

      osc.connect(lp);
      lp.connect(env);
      env.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    }
  }

  /** Battery '+' Reveal exterior hotspot: precision shutter release + deep soft pavilion drop */
  playApertureReveal(): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    this.triggerMechanicalDetent(ctx, dest, now, 980, 0.085, 1.1);
    this.triggerWarmThump(ctx, dest, now + 0.015, 96, 46, 0.24, 0.11);
  }

  /** Body "Dim optics / Illuminate optics" button: machined headlamp stalk relay click */
  playLampIgnition(illuminating: boolean): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    this.triggerMechanicalDetent(
      ctx,
      dest,
      now,
      illuminating ? 1420 : 880,
      0.082,
      1.35,
    );
    this.triggerWarmThump(
      ctx,
      dest,
      now + 0.008,
      illuminating ? 118 : 92,
      illuminating ? 74 : 52,
      0.07,
      0.048,
    );
  }

  /** Interior detail open/close & Launch booking confirm/cancel */
  playDetailChime(opening: boolean): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;

    this.triggerMechanicalDetent(ctx, dest, now, opening ? 1140 : 760, 0.072, 1.2);
    if (opening) {
      this.triggerWarmThump(ctx, dest, now + 0.018, 220, 146, 0.11, 0.042);
    }
  }

  /**
   * Hero IGNITE & Launch Start {Model} buttons:
   * Smooth, understated luxury acoustic ignition swell (tactile start detent + velvet airflow + sub-bass body).
   */
  playVehicleStartup(modelId: ModelId): void {
    if (!this.ensurePlayable() || !this.ctx || !this.masterGain) return;
    this.pendingLandingIgnition = null;
    const nowMs = performance.now();
    if (nowMs - this.lastIgnitionAt < 400) return;
    this.lastIgnitionAt = nowMs;
    const ctx = this.ctx;
    const dest = this.masterGain;
    const now = ctx.currentTime;
    const p = IGNITION_PROFILES[modelId];

    // 1) Precision aluminum start-button detent
    this.triggerMechanicalDetent(ctx, dest, now, 920, 0.11, 1.1);

    // 2) Smooth velvety acoustic low-end intake swell
    const startT = now + 0.04;
    const peakT = startT + 0.26;
    const endT = startT + p.duration;

    const breath = ctx.createBufferSource();
    breath.buffer = this.getPinkNoise(ctx);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.8;
    lp.frequency.setValueAtTime(110, startT);
    lp.frequency.exponentialRampToValueAtTime(p.swellPeakHz, peakT);
    lp.frequency.exponentialRampToValueAtTime(p.settleHz, endT);

    const airEnv = ctx.createGain();
    airEnv.gain.setValueAtTime(0.0001, startT);
    airEnv.gain.linearRampToValueAtTime(p.airGain, startT + 0.16);
    airEnv.gain.exponentialRampToValueAtTime(0.0001, endT);

    breath.connect(lp);
    lp.connect(airEnv);
    airEnv.connect(dest);
    breath.start(startT);
    breath.stop(endT + 0.04);

    // 3) Warm deep sub-bass body pulse (strictly < 110Hz)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(p.subHz * 0.78, startT);
    sub.frequency.exponentialRampToValueAtTime(p.subHz * 1.28, peakT);
    sub.frequency.exponentialRampToValueAtTime(p.subHz * 0.84, endT);

    const subEnv = ctx.createGain();
    subEnv.gain.setValueAtTime(0.0001, startT);
    subEnv.gain.linearRampToValueAtTime(p.subGain, startT + 0.14);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, endT);

    sub.connect(subEnv);
    subEnv.connect(dest);
    sub.start(startT);
    sub.stop(endT + 0.04);
  }

  // Strictly silent passive / background methods (no unwanted hums or auto-beeps)
  setSpatialFocus(_normalizedPan: number): void {}
  setSceneAmbience(_scene: Scene, _modelId: ModelId): void {}
  playParticleDissolve(_fromModel: ModelId, _toModel: ModelId): void {}
  playVehicleDriveIn(_modelId: ModelId): void {}
  playRangeWindGust(_direction: 'forward' | 'backward' = 'forward', _intensity = 0.7): void {}
  playRouteDraw(_chargeStops: number): void {}
  playCabinRise(): void {}
}

export const soundEngine = new AuvrenSoundEngine();
