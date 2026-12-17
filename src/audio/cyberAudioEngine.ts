import type { EqBand, Track } from '../types/player';

export const BUILTIN_SYNTH_TRACKS: Track[] = [
  {
    id: 'synth-night-city',
    title: 'Night City Overdrive',
    artist: 'G-AMP Synth Core',
    duration: 168,
    kind: 'synth',
    formatLabel: 'SYNTH · 48kHz',
    bpm: 128,
    synthPresetIndex: 0,
  },
  {
    id: 'synth-neon-rain',
    title: 'Neon Rain Protocol',
    artist: 'CyberDeck Unit 02',
    duration: 192,
    kind: 'synth',
    formatLabel: 'SYNTH · 48kHz',
    bpm: 104,
    synthPresetIndex: 1,
  },
  {
    id: 'synth-golook-pulse',
    title: 'Golook Chrome Pulse',
    artist: 'GolookShop SoundLab',
    duration: 156,
    kind: 'synth',
    formatLabel: 'SYNTH · 48kHz',
    bpm: 134,
    synthPresetIndex: 2,
  },
  {
    id: 'synth-sub-zero',
    title: 'Sub-Zero Bassline',
    artist: 'G-AMP Sub Harmonics',
    duration: 180,
    kind: 'synth',
    formatLabel: 'SYNTH · 48kHz',
    bpm: 118,
    synthPresetIndex: 3,
  },
];

export const DEFAULT_EQ_BANDS: EqBand[] = [
  { frequency: 60, label: '60Hz', gain: 2 },
  { frequency: 230, label: '230Hz', gain: 0 },
  { frequency: 910, label: '910Hz', gain: 1 },
  { frequency: 3600, label: '3.6kHz', gain: 2 },
  { frequency: 14000, label: '14kHz', gain: 3 },
];

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0],
  'Cyber Bass': [6, 4, -1, 2, 4],
  'Night City': [3, 1, -2, 4, 5],
  'Vocal Crisp': [-2, 0, 4, 5, 2],
};

interface SynthPattern {
  bpm: number;
  bassNotes: number[];
  arpNotes: number[];
  padChord: number[];
  wave: OscillatorType;
}

const SYNTH_PATTERNS: SynthPattern[] = [
  {
    // D minor darksynth
    bpm: 128,
    bassNotes: [73.42, 73.42, 87.31, 73.42, 65.41, 65.41, 82.41, 98.0],
    arpNotes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 440.0],
    padChord: [146.83, 220.0, 261.63],
    wave: 'sawtooth',
  },
  {
    // A minor blade runner
    bpm: 104,
    bassNotes: [55.0, 55.0, 65.41, 73.42, 49.0, 49.0, 61.74, 65.41],
    arpNotes: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63],
    padChord: [110.0, 164.81, 261.63],
    wave: 'triangle',
  },
  {
    // E minor chrome pulse
    bpm: 134,
    bassNotes: [82.41, 82.41, 98.0, 110.0, 73.42, 73.42, 92.5, 98.0],
    arpNotes: [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 493.88],
    padChord: [164.81, 246.94, 329.63],
    wave: 'sawtooth',
  },
  {
    // F minor sub wobble
    bpm: 118,
    bassNotes: [43.65, 43.65, 51.91, 58.27, 41.2, 41.2, 49.0, 51.91],
    arpNotes: [174.61, 207.65, 261.63, 349.23, 311.13, 261.63, 207.65, 261.63],
    padChord: [174.61, 261.63, 311.13],
    wave: 'square',
  },
];

export class CyberAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private synthBus: GainNode | null = null;
  private mediaElement: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;

  private currentTrack: Track | null = null;
  private isPlaying = false;
  private volume = 0.78;
  private muted = false;
  private bassBoost = true;
  private eqGains = DEFAULT_EQ_BANDS.map((b) => b.gain);

  // Synth playback state
  private synthTimer: number | null = null;
  private synthStep = 0;
  private synthElapsed = 0;
  private synthTickLast = 0;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;

  private onEndedCallback: (() => void) | null = null;
  private onTimeUpdateCallback: ((time: number, duration: number) => void) | null = null;
  private timeUpdateRaf: number | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 85;
      this.bassFilter.gain.value = this.bassBoost ? 7.5 : 0;

      this.eqFilters = DEFAULT_EQ_BANDS.map((band, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        if (idx === 0) filter.type = 'lowshelf';
        else if (idx === DEFAULT_EQ_BANDS.length - 1) filter.type = 'highshelf';
        else filter.type = 'peaking';
        filter.frequency.value = band.frequency;
        filter.Q.value = 1.1;
        filter.gain.value = this.eqGains[idx];
        return filter;
      });

      this.synthBus = this.ctx.createGain();
      this.synthBus.gain.value = 0.72;

      // Chain: source -> eqFilters -> bassFilter -> masterGain -> analyser -> destination
      for (let i = 0; i < this.eqFilters.length - 1; i++) {
        this.eqFilters[i].connect(this.eqFilters[i + 1]);
      }
      this.eqFilters[this.eqFilters.length - 1].connect(this.bassFilter);
      this.bassFilter.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.synthBus.connect(this.eqFilters[0]);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureMediaElement(): HTMLAudioElement {
    const ctx = this.ensureContext();
    if (!this.mediaElement) {
      this.mediaElement = new Audio();
      this.mediaElement.crossOrigin = 'anonymous';
      this.mediaElement.preload = 'auto';
      this.mediaElement.addEventListener('ended', () => {
        this.isPlaying = false;
        this.onEndedCallback?.();
      });
      this.mediaSource = ctx.createMediaElementSource(this.mediaElement);
      this.mediaSource.connect(this.eqFilters[0]);
    }
    return this.mediaElement;
  }

  public setCallbacks(
    onTimeUpdate: (time: number, duration: number) => void,
    onEnded: () => void
  ): void {
    this.onTimeUpdateCallback = onTimeUpdate;
    this.onEndedCallback = onEnded;
  }

  public async loadTrack(track: Track, autoPlay = true): Promise<void> {
    this.stopSynth();
    if (this.mediaElement) {
      this.mediaElement.pause();
    }

    this.currentTrack = track;
    this.synthElapsed = 0;
    this.synthStep = 0;

    if (track.kind === 'file' && track.url) {
      const audio = this.ensureMediaElement();
      audio.src = track.url;
      audio.currentTime = 0;
      if (autoPlay) {
        await this.play();
      } else {
        this.isPlaying = false;
        this.onTimeUpdateCallback?.(0, track.duration || 0);
      }
    } else {
      if (autoPlay) {
        await this.play();
      } else {
        this.isPlaying = false;
        this.onTimeUpdateCallback?.(0, track.duration);
      }
    }
  }

  public async play(): Promise<void> {
    if (!this.currentTrack) return;
    this.ensureContext();

    if (this.currentTrack.kind === 'file' && this.mediaElement) {
      try {
        await this.mediaElement.play();
        this.isPlaying = true;
        this.startTimeTicker();
      } catch {
        this.isPlaying = false;
      }
    } else {
      this.isPlaying = true;
      this.startSynth(this.currentTrack.synthPresetIndex ?? 0);
      this.startTimeTicker();
    }
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.currentTrack?.kind === 'file' && this.mediaElement) {
      this.mediaElement.pause();
    } else {
      this.stopSynth();
    }
    this.stopTimeTicker();
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.currentTrack?.kind === 'file' && this.mediaElement) {
      this.mediaElement.pause();
      this.mediaElement.currentTime = 0;
    }
    this.stopSynth();
    this.synthElapsed = 0;
    this.synthStep = 0;
    this.stopTimeTicker();
    this.onTimeUpdateCallback?.(0, this.getDuration());
  }

  public seek(seconds: number): void {
    if (!this.currentTrack) return;
    const duration = this.getDuration();
    const clamped = Math.max(0, Math.min(seconds, duration));
    if (this.currentTrack.kind === 'file' && this.mediaElement) {
      this.mediaElement.currentTime = clamped;
    } else {
      this.synthElapsed = clamped;
    }
    this.onTimeUpdateCallback?.(clamped, duration);
  }

  public getDuration(): number {
    if (!this.currentTrack) return 0;
    if (this.currentTrack.kind === 'file' && this.mediaElement && Number.isFinite(this.mediaElement.duration)) {
      return this.mediaElement.duration || this.currentTrack.duration;
    }
    return this.currentTrack.duration;
  }

  public getCurrentTime(): number {
    if (!this.currentTrack) return 0;
    if (this.currentTrack.kind === 'file' && this.mediaElement) {
      return this.mediaElement.currentTime || 0;
    }
    return this.synthElapsed;
  }

  public setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
  }

  public setBassBoost(enabled: boolean): void {
    this.bassBoost = enabled;
    if (this.bassFilter && this.ctx) {
      this.bassFilter.gain.setTargetAtTime(enabled ? 7.5 : 0, this.ctx.currentTime, 0.03);
    }
  }

  public setEqBand(index: number, gainDb: number): void {
    const clamped = Math.max(-12, Math.min(12, gainDb));
    this.eqGains[index] = clamped;
    if (this.eqFilters[index] && this.ctx) {
      this.eqFilters[index].gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.03);
    }
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlaying) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlaying) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public getBassEnergy(): number {
    if (!this.analyser || !this.isPlaying) return 0;
    const bins = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(bins);
    let sum = 0;
    const count = Math.min(8, bins.length);
    for (let i = 0; i < count; i++) sum += bins[i];
    return sum / (count * 255);
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  private startTimeTicker(): void {
    this.stopTimeTicker();
    this.synthTickLast = performance.now();
    const tick = (now: number) => {
      if (!this.isPlaying) return;
      if (this.currentTrack?.kind === 'synth') {
        const dt = (now - this.synthTickLast) / 1000;
        this.synthTickLast = now;
        this.synthElapsed += dt;
        const dur = this.currentTrack.duration;
        if (this.synthElapsed >= dur) {
          this.synthElapsed = dur;
          this.stopSynth();
          this.isPlaying = false;
          this.onTimeUpdateCallback?.(dur, dur);
          this.onEndedCallback?.();
          return;
        }
        this.onTimeUpdateCallback?.(this.synthElapsed, dur);
      } else if (this.currentTrack?.kind === 'file' && this.mediaElement) {
        const dur = this.getDuration();
        this.onTimeUpdateCallback?.(this.mediaElement.currentTime || 0, dur);
      }
      this.timeUpdateRaf = requestAnimationFrame(tick);
    };
    this.timeUpdateRaf = requestAnimationFrame(tick);
  }

  private stopTimeTicker(): void {
    if (this.timeUpdateRaf !== null) {
      cancelAnimationFrame(this.timeUpdateRaf);
      this.timeUpdateRaf = null;
    }
  }

  private startSynth(presetIndex: number): void {
    this.stopSynth();
    if (!this.ctx || !this.synthBus) return;
    const pattern = SYNTH_PATTERNS[presetIndex % SYNTH_PATTERNS.length];
    const stepMs = (60 / pattern.bpm / 2) * 1000; // 8th-note grid

    // Continuous atmospheric cyber pad
    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 680;
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    padGain.gain.linearRampToValueAtTime(0.11, this.ctx.currentTime + 0.6);
    padFilter.connect(padGain);
    padGain.connect(this.synthBus);
    this.padGain = padGain;

    this.padOscs = pattern.padChord.map((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = idx === 1 ? -9 : idx === 2 ? 9 : 0;
      osc.connect(padFilter);
      osc.start();
      return osc;
    });

    const triggerStep = () => {
      if (!this.ctx || !this.synthBus || !this.isPlaying) return;
      const t = this.ctx.currentTime;
      const step = this.synthStep;

      // 1. Punchy Kick on beats 0, 2, 4, 6
      if (step % 2 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(145, t);
        kickOsc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
        kickGain.gain.setValueAtTime(0.65, t);
        kickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        kickOsc.connect(kickGain);
        kickGain.connect(this.synthBus);
        kickOsc.start(t);
        kickOsc.stop(t + 0.24);
      }

      // 2. Crisp Cyber Snare on beats 2 & 6
      if (step % 4 === 2) {
        const bufSize = Math.floor(this.ctx.sampleRate * 0.12);
        const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1200;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.24, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        noise.connect(hp);
        hp.connect(ng);
        ng.connect(this.synthBus);
        noise.start(t);
      }

      // 3. Hi-hat on offbeats
      if (step % 2 === 1) {
        const bufSize = Math.floor(this.ctx.sampleRate * 0.04);
        const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6500;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.08, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        noise.connect(hp);
        hp.connect(ng);
        ng.connect(this.synthBus);
        noise.start(t);
      }

      // 4. Driving Cyberpunk Bassline
      const bassFreq = pattern.bassNotes[step % pattern.bassNotes.length];
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassGain = this.ctx.createGain();
      bassOsc.type = pattern.wave;
      bassOsc.frequency.setValueAtTime(bassFreq, t);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(880, t);
      bassFilter.frequency.exponentialRampToValueAtTime(190, t + 0.18);
      bassFilter.Q.value = 4.2;
      bassGain.gain.setValueAtTime(0.32, t);
      bassGain.gain.exponentialRampToValueAtTime(0.001, t + (stepMs / 1000) * 0.92);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.synthBus);
      bassOsc.start(t);
      bassOsc.stop(t + stepMs / 1000);

      // 5. Neon Arp Lead
      const arpFreq = pattern.arpNotes[step % pattern.arpNotes.length];
      const arpOsc = this.ctx.createOscillator();
      const arpFilter = this.ctx.createBiquadFilter();
      const arpGain = this.ctx.createGain();
      arpOsc.type = step % 3 === 0 ? 'square' : 'sawtooth';
      arpOsc.frequency.setValueAtTime(arpFreq, t);
      arpFilter.type = 'bandpass';
      arpFilter.frequency.setValueAtTime(arpFreq * 2.2, t);
      arpFilter.Q.value = 1.6;
      arpGain.gain.setValueAtTime(0.11, t);
      arpGain.gain.exponentialRampToValueAtTime(0.001, t + (stepMs / 1000) * 0.85);
      arpOsc.connect(arpFilter);
      arpFilter.connect(arpGain);
      arpGain.connect(this.synthBus);
      arpOsc.start(t);
      arpOsc.stop(t + stepMs / 1000);

      this.synthStep = (this.synthStep + 1) % 64;
    };

    triggerStep();
    this.synthTimer = window.setInterval(triggerStep, stepMs);
  }

  private stopSynth(): void {
    if (this.synthTimer !== null) {
      clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.padGain && this.ctx) {
      try {
        this.padGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      } catch {
        // ignore
      }
    }
    const oscs = this.padOscs;
    this.padOscs = [];
    setTimeout(() => {
      for (const osc of oscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      }
    }, 60);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
