import { SimEvent } from './types';

export class SeaAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private waveGain: GainNode | null = null;
  private waveRunning = false;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.waveGain && this.ctx) {
      this.waveGain.gain.setTargetAtTime(mute ? 0 : 0.03, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startWaveAmbience();
  }

  pauseAmbience(): void {
    if (this.waveGain && this.ctx) {
      this.waveGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
  }

  resumeAmbience(): void {
    if (this.waveGain && this.ctx && !this.muted) {
      this.waveGain.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.12);
    }
  }

  private startWaveAmbience(): void {
    if (!this.ctx || this.waveRunning) return;
    try {
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.6;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.18;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 120;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.03;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start();
      lfo.start();

      this.waveGain = gain;
      this.waveRunning = true;
    } catch {
      // Ignore in headless environments
    }
  }

  playEvent(ev: SimEvent): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    switch (ev.kind) {
      case 'jump':
        this.playTone(now, 'triangle', 220 * jitter, 490 * jitter, 0.18, 0.1);
        break;
      case 'land':
        this.playTone(now, 'sine', 160 * jitter, 75, 0.11, 0.11);
        break;
      case 'quiz_open':
        this.playTone(now, 'sine', 440, 587.33, 0.14, 0.07);
        break;
      case 'answer_correct': {
        const streak = ev.intensity ?? 1;
        const root = 523.25 * Math.pow(1.04, Math.min(5, streak - 1));
        this.playTone(now, 'triangle', root, root, 0.14, 0.12);
        this.playTone(now + 0.08, 'triangle', root * 1.25, root * 1.25, 0.22, 0.12);
        break;
      }
      case 'answer_wrong':
        this.playTone(now, 'sawtooth', 220, 140, 0.22, 0.12);
        this.playTone(now + 0.12, 'sawtooth', 165, 105, 0.26, 0.12);
        break;
      case 'knockback_start':
        this.playTone(now, 'triangle', 320, 130, 0.34, 0.11);
        break;
      case 'teleport_home':
        this.playTone(now, 'sine', 660, 180, 0.42, 0.13);
        this.playTone(now + 0.15, 'triangle', 480, 920, 0.45, 0.11);
        break;
      case 'victory': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
          this.playTone(now + idx * 0.11, 'triangle', n, n, 0.36, 0.13);
        });
        break;
      }
    }
  }

  private playTone(
    startTime: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
