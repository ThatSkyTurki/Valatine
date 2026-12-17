import type { GamePhase } from './types';

export class ValatineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGains: GainNode[] = [];
  private muted = false;
  private volume = 0.75;
  private started = false;
  private currentPhase: GamePhase = 'title';

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  private getEffectiveGain(): number {
    return this.muted ? 0 : this.volume * 0.6;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.getEffectiveGain();
      this.masterGain.connect(this.ctx.destination);
      this.setupAmbience();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveGain(), this.ctx.currentTime, 0.08);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveGain(), this.ctx.currentTime, 0.08);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private setupAmbience(): void {
    if (!this.ctx || !this.masterGain || this.started) return;
    this.started = true;

    // Soft filtered pink-ish wind noise
    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 1.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.08;

    noiseSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    noiseSrc.start();

    // Soft ambient rainfall texture routed from noise buffer
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1450;
    rainFilter.Q.value = 0.7;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    noiseSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);

    // Warm harmonic pad
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.09;
    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 900;
    this.ambientGain.connect(padFilter);
    padFilter.connect(this.masterGain);

    const freqs = [220, 277.18, 329.63, 440]; // A major warm chord
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.ambientGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 0.35 : 0.2;
      osc.connect(g);
      g.connect(this.ambientGain);
      osc.start();
      this.padOscs.push(osc);
      this.padGains.push(g);
    });
  }

  public setPhaseMood(phase: GamePhase): void {
    this.currentPhase = phase;
    if (!this.ctx || !this.windFilter || !this.windGain || !this.ambientGain) return;
    const t = this.ctx.currentTime;

    if (phase === 'intro') {
      // High altitude breeze -> storm builds
      this.windFilter.frequency.setTargetAtTime(520, t, 0.8);
      this.windGain.gain.setTargetAtTime(0.16, t, 0.8);
      this.setChord([220, 261.63, 329.63, 392.0], t); // Am7 atmospheric
    } else if (phase === 'island' || phase === 'island_wake' || phase === 'door_discovery') {
      // Quiet mysterious coastal island
      this.windFilter.frequency.setTargetAtTime(280, t, 1.0);
      this.windGain.gain.setTargetAtTime(0.07, t, 1.0);
      this.setChord([196, 246.94, 293.66, 369.99], t); // Gmaj7 gentle
    } else if (phase === 'portal_transition') {
      this.windFilter.frequency.setTargetAtTime(750, t, 0.4);
      this.windGain.gain.setTargetAtTime(0.18, t, 0.4);
    } else if (phase === 'open_world' || phase === 'hilltop_arrival') {
      // Expansive hopeful coastal village & open world
      this.windFilter.frequency.setTargetAtTime(380, t, 1.0);
      this.windGain.gain.setTargetAtTime(0.09, t, 1.0);
      this.setChord([261.63, 329.63, 392.0, 493.88], t); // Cmaj7 lush
    } else if (phase === 'ending') {
      this.windFilter.frequency.setTargetAtTime(320, t, 1.2);
      this.windGain.gain.setTargetAtTime(0.06, t, 1.2);
      this.setChord([293.66, 369.99, 440, 554.37], t); // Dmaj7 radiant
    }
  }

  private setChord(freqs: number[], time: number): void {
    this.padOscs.forEach((osc, i) => {
      if (freqs[i]) {
        osc.frequency.setTargetAtTime(freqs[i], time, 1.2);
      }
    });
  }

  public setTurbulenceIntensity(intensity: number): void {
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    if (this.currentPhase !== 'intro') return;
    const t = this.ctx.currentTime;
    this.windFilter.frequency.setTargetAtTime(420 + intensity * 780, t, 0.15);
    this.windGain.gain.setTargetAtTime(0.1 + intensity * 0.25, t, 0.15);
  }

  public setRainIntensity(intensity: number): void {
    if (!this.ctx || !this.rainGain) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    this.rainGain.gain.setTargetAtTime(clamped * 0.22, this.ctx.currentTime, 0.35);
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const duration = 2.8;

    // 1. White/pink noise burst for sharp lightning crack + rolling echo tail
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const noiseBuf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      ch[i] = lastOut * 3.2 + white * 0.16;
    }

    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = noiseBuf;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1100, t);
    crackFilter.frequency.exponentialRampToValueAtTime(140, t + 0.45);
    crackFilter.Q.value = 0.85;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, t);
    crackGain.gain.linearRampToValueAtTime(0.38, t + 0.025);
    crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.masterGain);
    crackSrc.start(t);
    crackSrc.stop(t + 0.6);

    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuf;
    const rumbleFilter = this.ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(220, t);
    rumbleFilter.frequency.linearRampToValueAtTime(145, t + 0.7);
    rumbleFilter.frequency.exponentialRampToValueAtTime(48, t + duration);
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.001, t);
    rumbleGain.gain.linearRampToValueAtTime(0.55, t + 0.12);
    rumbleGain.gain.linearRampToValueAtTime(0.42, t + 0.55);
    rumbleGain.gain.linearRampToValueAtTime(0.48, t + 0.85);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(this.masterGain);
    rumbleSrc.start(t);
    rumbleSrc.stop(t + duration);

    // 2. Deep sub-bass thunder body
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(84, t);
    subOsc.frequency.exponentialRampToValueAtTime(26, t + 2.2);
    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 115;
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.32, t + 0.08);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 2.3);
    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(t);
    subOsc.stop(t + 2.35);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(460, t + 0.14);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playDash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.22);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  public playStep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.05);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playShutterClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Crisp dual mechanical leaf-shutter click
    [0, 0.055].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1850 : 1420, t + offset);
      osc.frequency.exponentialRampToValueAtTime(280, t + offset + 0.032);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.1, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.036);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.04);
    });
  }

  public playMemoryChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = this.ctx.currentTime + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.75);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.8);
    });
  }

  public playPortalTransition(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const freqs = [220, 329.63, 440, 659.25];
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.8, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.5, t + 1.8);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 2.2);
    });
  }

  public playSeashellCollect(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = this.ctx.currentTime + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playSeagullCall(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const baseTime = this.ctx.currentTime;
    const syllables = Math.random() > 0.35 ? 2 : 3;
    const pitchScale = 0.9 + Math.random() * 0.25;

    for (let s = 0; s < syllables; s++) {
      const t = baseTime + s * 0.26;
      const dur = s === syllables - 1 ? 0.32 : 0.20;
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      const startF = (1450 - s * 140) * pitchScale;
      const peakF = (1950 - s * 160) * pitchScale;
      const endF = (920 - s * 90) * pitchScale;

      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.linearRampToValueAtTime(peakF, t + dur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(endF, t + dur);

      mod.frequency.setValueAtTime(28, t);
      modGain.gain.setValueAtTime(35, t);
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650 * pitchScale, t);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      mod.start(t);
      osc.start(t);
      mod.stop(t + dur + 0.03);
      osc.stop(t + dur + 0.03);
    }
  }

  public playConcertNote(stepIndex: number, distanceScale: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const vol = THREE_CLAMP(distanceScale, 0, 1) * 0.075;
    if (vol < 0.004) return;
    const scaleNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 783.99, 659.25];
    const freq = scaleNotes[stepIndex % scaleNotes.length];
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.48);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.52);
  }

  public playServiceBell(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const partials = [
      { freq: 1568, gain: 0.14, decay: 0.72 },
      { freq: 3136, gain: 0.08, decay: 0.48 },
      { freq: 4698, gain: 0.045, decay: 0.30 },
    ];
    for (let tap = 0; tap < 2; tap++) {
      const start = now + tap * 0.19;
      for (let i = 0; i < partials.length; i++) {
        const p = partials[i];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, start);
        g.gain.setValueAtTime(0.0008, start);
        g.gain.linearRampToValueAtTime(p.gain * (tap === 0 ? 1 : 0.78), start + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0005, start + p.decay);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + p.decay + 0.04);
      }
    }
  }

  public dispose(): void {
    this.padOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    this.padOscs = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
