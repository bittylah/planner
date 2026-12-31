'use client';

export type HabitSoundVibe =
  | 'water'
  | 'prayer'
  | 'dental'
  | 'reading'
  | 'energy'
  | 'sleep'
  | 'calm'
  | 'focus'
  | 'glow'
  | 'gold'
  | 'bloom';

export interface SoundSettings {
  enabled: boolean;
  volume: number; // 0 to 1
}

export const SOUND_STORAGE_KEY = 'daybloom_sfx_v1';

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  enabled: true,
  volume: 0.65,
};

// Warm D major pentatonic frequencies for ascending habit progress ticks
const PENTATONIC_SCALE = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
];

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

class DaybloomSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private enabled = DEFAULT_SOUND_SETTINGS.enabled;
  private volume = DEFAULT_SOUND_SETTINGS.volume;
  private lastTickMs = 0;

  setSettings(settings: SoundSettings): void {
    this.enabled = Boolean(settings.enabled);
    this.volume = Math.max(0, Math.min(1, Number.isFinite(settings.volume) ? settings.volume : 0.65));
    if (this.masterGain && this.ctx) {
      const target = this.enabled ? this.scaledMasterGain() : 0;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
  }

  private scaledMasterGain(): number {
    // Smooth perceptual curve so full volume stays refined and gentle
    return Math.pow(this.volume, 1.45) * 0.52;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) return null;
      try {
        const ctx = new Ctor();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 12;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.14;

        const master = ctx.createGain();
        master.gain.value = this.enabled ? this.scaledMasterGain() : 0;

        master.connect(compressor);
        compressor.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = master;
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Lightly smoothed white/pink blend for warmer, organic transients
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.25;
      b1 = 0.8 * b1 + white * 0.35;
      data[i] = Math.max(-1, Math.min(1, b0 * 0.45 + b1 * 0.35 + white * 0.2));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /** Must be triggered inside or after a user gesture to unlock AudioContext on iOS Safari. */
  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // ignore autoplay rejections until next gesture
      });
    }

    if (!this.unlocked) {
      try {
        // Play a 1-sample silent buffer to satisfy iOS Safari hardware audio unlock
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        this.unlocked = true;
      } catch {
        // retry on next gesture
      }
    }
  }

  private prepare(): { ctx: AudioContext; out: GainNode; now: number } | null {
    if (!this.enabled || this.volume <= 0.001) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.masterGain.gain.setValueAtTime(this.scaledMasterGain(), ctx.currentTime);
    return { ctx, out: this.masterGain, now: ctx.currentTime };
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    opts: {
      freq: number;
      endFreq?: number;
      startTime: number;
      duration: number;
      gain: number;
      type?: OscillatorType;
      attack?: number;
      filterFreq?: number;
      filterType?: BiquadFilterType;
    }
  ): void {
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);
    if (opts.endFreq !== undefined && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.endFreq),
        opts.startTime + opts.duration
      );
    }

    const env = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.004, opts.duration * 0.45);
    env.gain.setValueAtTime(0.0001, opts.startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), opts.startTime + atk);
    env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, opts.startTime);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(out);
    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.03);
  }

  private playNoise(
    ctx: AudioContext,
    out: AudioNode,
    opts: {
      startTime: number;
      duration: number;
      gain: number;
      filterFreq: number;
      filterEndFreq?: number;
      filterType?: BiquadFilterType;
      Q?: number;
      attack?: number;
    }
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const maxOffset = Math.max(0, src.buffer.duration - opts.duration - 0.05);
    const offset = Math.random() * maxOffset;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(opts.Q ?? 1.4, opts.startTime);
    filter.frequency.setValueAtTime(opts.filterFreq, opts.startTime);
    if (opts.filterEndFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.filterEndFreq),
        opts.startTime + opts.duration
      );
    }

    const env = ctx.createGain();
    const atk = Math.min(opts.attack ?? 0.004, opts.duration * 0.45);
    env.gain.setValueAtTime(0.0001, opts.startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), opts.startTime + atk);
    env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(out);
    src.start(opts.startTime, offset, opts.duration + 0.04);
  }

  /** Ultra-subtle muted micro-tick for tabs, navigation, toggles, and stepping */
  microTick(pitchScale = 1): void {
    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastTickMs < 28) return;
    this.lastTickMs = perfNow;

    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    this.playTone(ctx, out, {
      freq: 820 * pitchScale,
      endFreq: 480 * pitchScale,
      startTime: now,
      duration: 0.026,
      gain: 0.14,
      attack: 0.002,
      filterFreq: 2200,
    });
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.012,
      gain: 0.08,
      filterFreq: 3100 * pitchScale,
      filterType: 'highpass',
      Q: 0.8,
      attack: 0.001,
    });
  }

  /** Warm wooden marimba / mechanical tap rising gently in pitch as habit nears 100% */
  habitTick(progressRatio = 0.5): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    const clamped = Math.max(0, Math.min(1, progressRatio));
    const idx = Math.min(
      PENTATONIC_SCALE.length - 1,
      Math.floor(clamped * PENTATONIC_SCALE.length)
    );
    const freq = PENTATONIC_SCALE[idx];

    // Warm marimba fundamental
    this.playTone(ctx, out, {
      freq,
      startTime: now,
      duration: 0.16,
      gain: 0.28,
      attack: 0.003,
      filterFreq: 2400,
    });
    // Subtle woody bar overtone (~3.98x fundamental, very fast decay)
    this.playTone(ctx, out, {
      freq: freq * 3.98,
      startTime: now,
      duration: 0.042,
      gain: 0.065,
      attack: 0.0015,
    });
    // Soft mechanical detent click
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.016,
      gain: 0.12,
      filterFreq: 2600,
      filterType: 'bandpass',
      Q: 1.6,
      attack: 0.001,
    });
  }

  /** Tailored, brief harmonic completion chime/bloom chord */
  habitComplete(vibe: HabitSoundVibe = 'bloom'): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    if (vibe === 'water') {
      // Two crisp rising droplets melting into a soft aqua shimmer chord
      this.playTone(ctx, out, {
        freq: 510,
        endFreq: 910,
        startTime: now,
        duration: 0.085,
        gain: 0.22,
        attack: 0.004,
      });
      this.playTone(ctx, out, {
        freq: 690,
        endFreq: 1210,
        startTime: now + 0.08,
        duration: 0.095,
        gain: 0.18,
        attack: 0.004,
      });
      [587.33, 739.99, 1174.66].forEach((f, i) => {
        this.playTone(ctx, out, {
          freq: f,
          startTime: now + 0.11 + i * 0.045,
          duration: 0.95,
          gain: 0.1 - i * 0.018,
          attack: 0.02,
          filterFreq: 2800,
        });
      });
      return;
    }

    if (vibe === 'prayer') {
      // Serene warm singing bowl / soft bell
      const base = 293.66; // D4
      this.playTone(ctx, out, {
        freq: base,
        startTime: now,
        duration: 1.55,
        gain: 0.22,
        attack: 0.018,
        filterFreq: 1600,
      });
      this.playTone(ctx, out, {
        freq: base * 1.5, // A4 warm fifth
        startTime: now + 0.012,
        duration: 1.35,
        gain: 0.13,
        attack: 0.022,
        filterFreq: 1900,
      });
      this.playTone(ctx, out, {
        freq: base * 2.004, // subtle warm shimmer beating
        startTime: now + 0.02,
        duration: 1.4,
        gain: 0.11,
        attack: 0.024,
        filterFreq: 2200,
      });
      this.playTone(ctx, out, {
        freq: base * 3,
        startTime: now + 0.03,
        duration: 0.72,
        gain: 0.045,
        attack: 0.014,
      });
      return;
    }

    if (vibe === 'dental') {
      // Crisp crystalline sparkle gleam
      [659.25, 987.77, 1479.98].forEach((f, i) => {
        this.playTone(ctx, out, {
          freq: f,
          startTime: now + i * 0.048,
          duration: 0.72 - i * 0.08,
          gain: 0.16 - i * 0.03,
          type: i === 2 ? 'sine' : 'triangle',
          attack: 0.004,
          filterFreq: 4200,
        });
      });
      return;
    }

    if (vibe === 'reading') {
      // Soft rolled felt-piano major-7th chord
      [392.0, 493.88, 587.33, 739.99].forEach((f, i) => {
        this.playTone(ctx, out, {
          freq: f,
          startTime: now + i * 0.042,
          duration: 1.15,
          gain: 0.13 - i * 0.016,
          attack: 0.012,
          filterFreq: 1850,
        });
      });
      return;
    }

    if (vibe === 'sleep' || vibe === 'calm') {
      // Velvet low shimmer swell
      [261.63, 392.0, 587.33].forEach((f, i) => {
        this.playTone(ctx, out, {
          freq: f,
          startTime: now + i * 0.055,
          duration: 1.35,
          gain: 0.14 - i * 0.025,
          attack: 0.045,
          filterFreq: 1450,
        });
      });
      return;
    }

    if (vibe === 'gold') {
      // Refined gilded chime
      [440.0, 554.37, 659.25, 987.77].forEach((f, i) => {
        this.playTone(ctx, out, {
          freq: f,
          startTime: now + i * 0.038,
          duration: 0.92,
          gain: 0.13 - i * 0.02,
          attack: 0.006,
          filterFreq: 3400,
        });
      });
      return;
    }

    // Crisp modern crystalline bloom chord (bloom / energy / focus / glow)
    [587.33, 739.99, 880.0, 1318.51].forEach((f, i) => {
      this.playTone(ctx, out, {
        freq: f,
        startTime: now + i * 0.038,
        duration: 0.95 - i * 0.06,
        gain: 0.135 - i * 0.02,
        attack: 0.006,
        filterFreq: 3600,
      });
    });
  }

  /** Subtle realistic liquid pour + rising plops synced with Drink Water glass animation */
  waterPour(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    // Gentle carafe tip anticipation breath (0–180ms)
    this.playNoise(ctx, out, {
      startTime: now + 0.05,
      duration: 0.16,
      gain: 0.04,
      filterFreq: 680,
      filterEndFreq: 950,
      filterType: 'bandpass',
      Q: 0.9,
      attack: 0.04,
    });

    // Main continuous falling liquid stream sweeping gently up as glass fills (240ms–920ms)
    this.playNoise(ctx, out, {
      startTime: now + 0.24,
      duration: 0.68,
      gain: 0.2,
      filterFreq: 760,
      filterEndFreq: 1850,
      filterType: 'bandpass',
      Q: 1.5,
      attack: 0.06,
    });
    // Crisp high delicate splash sparkle layered softly on impact
    this.playNoise(ctx, out, {
      startTime: now + 0.28,
      duration: 0.56,
      gain: 0.075,
      filterFreq: 2600,
      filterEndFreq: 3400,
      filterType: 'highpass',
      Q: 0.7,
      attack: 0.05,
    });

    // Organic rising aeration bubble plops inside the rising stream
    const bubbles = [
      { t: 0.30, f0: 420, f1: 780, g: 0.14 },
      { t: 0.44, f0: 540, f1: 930, g: 0.11 },
      { t: 0.61, f0: 620, f1: 1090, g: 0.1 },
      { t: 0.77, f0: 710, f1: 1240, g: 0.095 },
    ];
    for (const b of bubbles) {
      this.playTone(ctx, out, {
        freq: b.f0,
        endFreq: b.f1,
        startTime: now + b.t,
        duration: 0.065,
        gain: b.g,
        attack: 0.004,
      });
    }

    // Final settling droplet plop as tail detaches (~910ms)
    this.playTone(ctx, out, {
      freq: 560,
      endFreq: 1020,
      startTime: now + 0.91,
      duration: 0.095,
      gain: 0.15,
      attack: 0.004,
    });
  }

  /** Crisp metallic coin-drop clink with delicate glass jar resonance */
  coinDeposit(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    // Tiny soft jar-lid lift tap
    this.playTone(ctx, out, {
      freq: 290,
      endFreq: 190,
      startTime: now,
      duration: 0.045,
      gain: 0.12,
      attack: 0.002,
      filterFreq: 1200,
    });

    const hit = now + 0.19;
    // Primary metallic coin clink (refined inharmonic partials)
    this.playTone(ctx, out, { freq: 2680, startTime: hit, duration: 0.22, gain: 0.15, attack: 0.001 });
    this.playTone(ctx, out, { freq: 4120, startTime: hit, duration: 0.16, gain: 0.11, attack: 0.001 });
    this.playTone(ctx, out, { freq: 5890, startTime: hit, duration: 0.11, gain: 0.06, attack: 0.001 });

    // Subtle glass jar rim resonance
    this.playTone(ctx, out, { freq: 1340, startTime: hit + 0.005, duration: 0.34, gain: 0.11, attack: 0.003 });
    this.playTone(ctx, out, { freq: 2010, startTime: hit + 0.008, duration: 0.25, gain: 0.055, attack: 0.003 });

    // Tiny settling bounce clink
    const bounce = hit + 0.092;
    this.playTone(ctx, out, { freq: 2960, startTime: bounce, duration: 0.14, gain: 0.08, attack: 0.001 });
    this.playTone(ctx, out, { freq: 4540, startTime: bounce, duration: 0.1, gain: 0.055, attack: 0.001 });
  }

  /** Soft muffled felt-like tick for savings jar withdrawals */
  coinWithdraw(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    this.playTone(ctx, out, {
      freq: 225,
      endFreq: 128,
      startTime: now,
      duration: 0.075,
      gain: 0.24,
      attack: 0.003,
      filterFreq: 640,
    });
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.042,
      gain: 0.085,
      filterFreq: 900,
      filterType: 'lowpass',
      attack: 0.004,
    });
  }

  /** Clean tactile bubble pop for adding a task */
  taskAdd(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    this.playTone(ctx, out, {
      freq: 310,
      endFreq: 590,
      startTime: now,
      duration: 0.058,
      gain: 0.24,
      attack: 0.003,
      filterFreq: 2100,
    });
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.015,
      gain: 0.075,
      filterFreq: 2800,
      filterType: 'bandpass',
      Q: 1.5,
      attack: 0.001,
    });
  }

  /** Soft airy snap-chime for completing a task */
  taskComplete(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    // Crisp airy micro-snap
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.024,
      gain: 0.13,
      filterFreq: 3200,
      filterType: 'bandpass',
      Q: 1.8,
      attack: 0.001,
    });
    // Calm ascending two-note chime
    this.playTone(ctx, out, {
      freq: 493.88, // B4
      startTime: now + 0.01,
      duration: 0.24,
      gain: 0.17,
      attack: 0.004,
      filterFreq: 2800,
    });
    this.playTone(ctx, out, {
      freq: 739.99, // F#5
      startTime: now + 0.062,
      duration: 0.42,
      gain: 0.18,
      attack: 0.006,
      filterFreq: 3200,
    });
  }

  /** Smooth airy swoosh/slide for moving overdue tasks to today */
  taskReschedule(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    // Airy upward-gliding swoosh
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.25,
      gain: 0.22,
      filterFreq: 360,
      filterEndFreq: 1680,
      filterType: 'bandpass',
      Q: 1.1,
      attack: 0.045,
    });
    // Subtle soft landing detent tick
    this.playTone(ctx, out, {
      freq: 440,
      endFreq: 587.33,
      startTime: now + 0.15,
      duration: 0.12,
      gain: 0.13,
      attack: 0.008,
      filterFreq: 2000,
    });
  }
  /** Crisp, slightly randomized mechanical typewriter keystroke + platen thud */
  platenKeystroke(kind: 'char' | 'space' | 'backspace' = 'char'): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    const jitter = 0.94 + Math.random() * 0.12;
    if (kind === 'space') {
      // Deeper hollow wooden spacebar thock
      this.playTone(ctx, out, {
        freq: 165 * jitter,
        endFreq: 96 * jitter,
        startTime: now,
        duration: 0.048,
        gain: 0.24,
        attack: 0.002,
        filterFreq: 720,
      });
      this.playNoise(ctx, out, {
        startTime: now,
        duration: 0.022,
        gain: 0.12,
        filterFreq: 1450 * jitter,
        filterType: 'bandpass',
        Q: 1.2,
        attack: 0.001,
      });
      return;
    }

    if (kind === 'backspace') {
      // Crisp lighter mechanical ratchet tick
      this.playNoise(ctx, out, {
        startTime: now,
        duration: 0.016,
        gain: 0.11,
        filterFreq: 2600 * jitter,
        filterType: 'bandpass',
        Q: 1.8,
        attack: 0.001,
      });
      this.playTone(ctx, out, {
        freq: 360 * jitter,
        endFreq: 210 * jitter,
        startTime: now,
        duration: 0.028,
        gain: 0.1,
        attack: 0.001,
        filterFreq: 1600,
      });
      return;
    }

    // Regular key strike: subtle platen impact thump + crisp ink-slug snap
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.02,
      gain: 0.15,
      filterFreq: 2350 * jitter,
      filterType: 'bandpass',
      Q: 1.5,
      attack: 0.001,
    });
    this.playNoise(ctx, out, {
      startTime: now + 0.005,
      duration: 0.014,
      gain: 0.09,
      filterFreq: 4200 * jitter,
      filterType: 'highpass',
      Q: 0.8,
      attack: 0.001,
    });
    this.playTone(ctx, out, {
      freq: 225 * jitter,
      endFreq: 118 * jitter,
      startTime: now,
      duration: 0.036,
      gain: 0.16,
      attack: 0.0015,
      filterFreq: 980,
    });
  }

  /** Classic soft brass carriage return bell + smooth return slide */
  platenReturn(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    // Subtle luxury brass bell ping (gentle & warm, never piercing)
    this.playTone(ctx, out, {
      freq: 1760,
      startTime: now,
      duration: 0.62,
      gain: 0.11,
      attack: 0.002,
      filterFreq: 3600,
    });
    this.playTone(ctx, out, {
      freq: 3524,
      startTime: now + 0.002,
      duration: 0.28,
      gain: 0.04,
      attack: 0.002,
    });

    // Carriage gliding back across the metallic rail
    this.playNoise(ctx, out, {
      startTime: now + 0.035,
      duration: 0.19,
      gain: 0.13,
      filterFreq: 1650,
      filterEndFreq: 680,
      filterType: 'bandpass',
      Q: 1.3,
      attack: 0.02,
    });
    // Soft left-margin lock detent
    this.playTone(ctx, out, {
      freq: 260,
      endFreq: 145,
      startTime: now + 0.21,
      duration: 0.038,
      gain: 0.13,
      attack: 0.002,
      filterFreq: 900,
    });
  }

  /** Silky paper sheet pulled up into carriage + warm lamp click */
  platenSheetIn(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    // Upward cotton paper slide
    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.26,
      gain: 0.19,
      filterFreq: 620,
      filterEndFreq: 1950,
      filterType: 'bandpass',
      Q: 1.0,
      attack: 0.055,
    });
    // Gentle roller ratchet catch
    this.playTone(ctx, out, {
      freq: 310,
      endFreq: 185,
      startTime: now + 0.16,
      duration: 0.04,
      gain: 0.11,
      attack: 0.002,
      filterFreq: 1100,
    });
    // Tiny warm lamp bloom click as sheet locks in
    this.playTone(ctx, out, {
      freq: 1180,
      endFreq: 740,
      startTime: now + 0.23,
      duration: 0.035,
      gain: 0.09,
      attack: 0.002,
      filterFreq: 2800,
    });
  }

  /** Crisp soft paper slide away when closing or swapping sheets */
  platenSheetOut(): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.19,
      gain: 0.15,
      filterFreq: 1700,
      filterEndFreq: 520,
      filterType: 'bandpass',
      Q: 1.05,
      attack: 0.025,
    });
  }

  /** Tactile index-card Box drawer open/close sound */
  platenDrawer(open: boolean): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.16,
      gain: 0.13,
      filterFreq: open ? 560 : 1240,
      filterEndFreq: open ? 1320 : 480,
      filterType: 'bandpass',
      Q: 1.2,
      attack: 0.025,
    });
    this.playTone(ctx, out, {
      freq: open ? 420 : 340,
      endFreq: open ? 290 : 210,
      startTime: now + 0.08,
      duration: 0.034,
      gain: 0.09,
      attack: 0.002,
      filterFreq: 1300,
    });
  }

  /** Physical desk lamp / daylight switch clink */
  platenLampToggle(toDarkDesk: boolean): void {
    const ready = this.prepare();
    if (!ready) return;
    const { ctx, out, now } = ready;

    this.playNoise(ctx, out, {
      startTime: now,
      duration: 0.015,
      gain: 0.13,
      filterFreq: toDarkDesk ? 2600 : 3400,
      filterType: 'highpass',
      attack: 0.001,
    });
    this.playTone(ctx, out, {
      freq: toDarkDesk ? 620 : 940,
      endFreq: toDarkDesk ? 410 : 720,
      startTime: now + 0.004,
      duration: 0.055,
      gain: 0.12,
      attack: 0.002,
      filterFreq: 2600,
    });
  }
}

export const sfx = new DaybloomSoundEngine();
