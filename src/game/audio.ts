// Procedural Web Audio API 16-bit retro synth sound engine

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.28, this.ctx.currentTime, 0.015);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.28;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.25,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume = 0.18, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public slash(comboStep = 0): void {
    const base = 420 + comboStep * 55;
    this.playNoise(0.075, this.jitter(1400), 0.16);
    this.playTone(this.jitter(base), this.jitter(base * 0.42), 0.08, 'triangle', 0.2);
  }

  public hit(heavy = false): void {
    if (heavy) {
      this.playNoise(0.11, this.jitter(600), 0.28);
      this.playTone(this.jitter(220), 65, 0.13, 'sawtooth', 0.32);
    } else {
      this.playNoise(0.06, this.jitter(950), 0.16);
      this.playTone(this.jitter(310), 120, 0.07, 'square', 0.18);
    }
  }

  public kill(): void {
    this.playNoise(0.14, this.jitter(520), 0.25);
    this.playTone(this.jitter(260), 72, 0.16, 'sawtooth', 0.26);
    this.playTone(this.jitter(520), 780, 0.1, 'triangle', 0.15, 0.03);
  }

  public dash(): void {
    this.playNoise(0.09, this.jitter(2100), 0.18);
    this.playTone(this.jitter(360), this.jitter(680), 0.09, 'sine', 0.18);
  }

  public parry(): void {
    this.playTone(660, 1320, 0.11, 'square', 0.24);
    this.playTone(990, 1980, 0.14, 'triangle', 0.24, 0.03);
  }

  public flare(isNova = false): void {
    if (isNova) {
      this.playNoise(0.24, 900, 0.32);
      this.playTone(220, 880, 0.22, 'sawtooth', 0.28);
      this.playTone(440, 110, 0.28, 'triangle', 0.26, 0.04);
    } else {
      this.playTone(this.jitter(640), this.jitter(290), 0.12, 'sawtooth', 0.2);
      this.playNoise(0.07, 1800, 0.12);
    }
  }

  public telegraph(): void {
    this.playTone(this.jitter(300), this.jitter(580), 0.16, 'sine', 0.11);
  }

  public brazierIgnite(): void {
    this.playTone(440, 660, 0.08, 'triangle', 0.18);
    this.playTone(660, 880, 0.12, 'triangle', 0.18, 0.05);
  }

  public playerHurt(): void {
    this.playNoise(0.16, 420, 0.3);
    this.playTone(180, 58, 0.2, 'sawtooth', 0.35);
  }

  public relicPick(): void {
    this.playTone(523.25, 523.25, 0.08, 'triangle', 0.22, 0);
    this.playTone(659.25, 659.25, 0.08, 'triangle', 0.22, 0.06);
    this.playTone(783.99, 1046.5, 0.16, 'triangle', 0.25, 0.12);
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.18, 'triangle', 0.24, idx * 0.1);
    });
  }

  public gameOver(): void {
    this.playTone(330, 260, 0.18, 'sawtooth', 0.24, 0);
    this.playTone(247, 175, 0.22, 'sawtooth', 0.24, 0.16);
    this.playTone(165, 82, 0.36, 'sawtooth', 0.26, 0.34);
  }
}

export const retroAudio = new RetroAudioEngine();
