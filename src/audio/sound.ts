import { Composer, STEPS, STEP_SECONDS, type Mood, type Note } from './score';

export type Effect =
  | 'press' | 'lift' | 'place' | 'buy' | 'upgrade' | 'milestone' | 'paint' | 'depart' | 'arrive'
  | 'common' | 'uncommon' | 'rare' | 'legendary' | 'secret' | 'visitor' | 'won' | 'lost';

const hz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

interface Tone {
  readonly at: number;
  readonly pitch: number;
  readonly level: number;
  /** Seconds to rise and to fade. */
  readonly rise: number;
  readonly fade: number;
  readonly type?: OscillatorType;
  /** Lowpass cutoff. */
  readonly cut?: number;
  /** Share that goes to the echoing room. */
  readonly room?: number;
}

/** Plays the score and the effects into any audio context, so it can also be rendered and measured. */
export class Player {
  readonly music: GainNode;
  readonly effects: GainNode;
  private readonly room: ConvolverNode;
  private readonly noise: AudioBuffer;
  /** Repeated presses climb a little instead of hammering one note. */
  private climb = { at: 0, step: 0 };

  constructor(private readonly ctx: BaseAudioContext, private readonly random: () => number = Math.random) {
    const out = new DynamicsCompressorNode(ctx, { threshold: -16, ratio: 4, attack: 0.01, release: 0.3 });
    const soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7500 });
    out.connect(soft).connect(new GainNode(ctx, { gain: 1.7 })).connect(ctx.destination);
    this.music = new GainNode(ctx, { gain: 0 });
    this.effects = new GainNode(ctx, { gain: 0 });
    this.music.connect(out);
    this.effects.connect(out);
    this.noise = this.hiss(2, () => 1);
    this.room = new ConvolverNode(ctx, { buffer: this.hiss(2.6, (t) => (1 - t) ** 3) });
    const damp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 });
    this.room.connect(damp).connect(out);
  }

  private hiss(seconds: number, shape: (t: number) => number): AudioBuffer {
    const { sampleRate } = this.ctx;
    const buffer = new AudioBuffer({ length: Math.floor(seconds * sampleRate), numberOfChannels: 2, sampleRate });
    for (const channel of [0, 1]) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i += 1) data[i] = (this.random() * 2 - 1) * shape(i / data.length);
    }
    return buffer;
  }

  private envelope(bus: GainNode, { at, level, rise, fade, room = 0.3 }: Omit<Tone, 'pitch'>): GainNode {
    const gain = new GainNode(this.ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + rise);
    gain.gain.setTargetAtTime(0, at + rise, fade / 4);
    gain.connect(bus);
    if (room > 0) {
      // The room sits outside the bus, so what is sent has to follow the bus volume.
      const send = new GainNode(this.ctx, { gain: room * bus.gain.value });
      gain.connect(send).connect(this.room);
    }
    return gain;
  }

  private tone(bus: GainNode, t: Tone): void {
    const osc = new OscillatorNode(this.ctx, { type: t.type ?? 'sine', frequency: hz(t.pitch) });
    const end = this.envelope(bus, t);
    if (t.cut) osc.connect(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: t.cut })).connect(end);
    else osc.connect(end);
    osc.start(t.at);
    osc.stop(t.at + t.rise + t.fade * 2);
  }

  /** A soft struck bell: a tone with a quiet, quicker overtone. */
  private bell(bus: GainNode, at: number, pitch: number, level: number, fade = 1.6): void {
    this.tone(bus, { at, pitch, level, rise: 0.008, fade, room: 0.6 });
    this.tone(bus, { at, pitch: pitch + 19.02, level: level * 0.16, rise: 0.005, fade: fade * 0.4, room: 0.4 });
  }

  /** Filtered noise: shakers, paper, wood, and rails. */
  private brush(bus: GainNode, at: number, level: number, band: number, fade: number, q = 1, rise = 0.006): void {
    const source = new AudioBufferSourceNode(this.ctx, { buffer: this.noise });
    source.connect(new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: band, Q: q })).connect(this.envelope(bus, { at, level, rise, fade, room: 0.12 }));
    source.start(at, this.random() * 1.2);
    source.stop(at + rise + fade * 2);
  }

  /** The beat of wheels over a rail joint. */
  rail(at: number, travelling: boolean): void {
    const level = travelling ? 0.2 : 0.15;
    for (const [after, share] of [[0, 1], [0.13, 0.7]] as const) {
      this.brush(this.effects, at + after, level * share, 210, 0.1, 1.6, 0.012);
      this.tone(this.effects, { at: at + after, pitch: 33, level: level * 0.55 * share, rise: 0.012, fade: 0.14, room: 0 });
    }
  }

  note({ voice, pitch, level }: Note, at: number): void {
    const bus = this.music;
    const long = STEPS * STEP_SECONDS;
    switch (voice) {
      case 'pad':
        for (const detune of [-0.06, 0.06]) this.tone(bus, { at, pitch: pitch + detune, level: level * 0.05, rise: 2.6, fade: long * 0.9, type: 'triangle', cut: 900, room: 0.5 });
        break;
      case 'bass': this.tone(bus, { at, pitch, level: level * 0.16, rise: 0.12, fade: 4.5, type: 'triangle', cut: 320, room: 0.1 }); break;
      case 'bell': this.bell(bus, at, pitch, level * 0.15, 2.4); break;
      case 'pluck': this.tone(bus, { at, pitch, level: level * 0.11, rise: 0.008, fade: 0.55, type: 'triangle', cut: 1700, room: 0.35 }); break;
      case 'air':
        this.tone(bus, { at, pitch, level: level * 0.035, rise: 2.8, fade: 5, room: 0.9 });
        this.tone(bus, { at, pitch: pitch + 12.05, level: level * 0.014, rise: 3.2, fade: 4, room: 0.9 });
        break;
      case 'low': this.tone(bus, { at, pitch, level: level * 0.11, rise: 0.5, fade: 3.4, room: 0.3 }); break;
      case 'shaker': this.brush(bus, at, level * 0.06, 5200, 0.09, 0.8, 0.018); break;
      case 'wood': this.tone(bus, { at, pitch, level: level * 0.1, rise: 0.004, fade: 0.14, room: 0.4 }); break;
    }
  }

  effect(name: Effect, at: number): void {
    const bus = this.effects;
    const bells = (pitches: readonly number[], gap: number, level = 0.16) => pitches.forEach((p, i) => this.bell(bus, at + i * gap, p, level));
    const wood = (pitch: number, level = 0.2) => {
      this.tone(bus, { at, pitch, level, rise: 0.004, fade: 0.12, room: 0.2 });
      this.brush(bus, at, level * 0.5, 900, 0.06, 1.5);
    };
    switch (name) {
      case 'press': wood(67, 0.09); break;
      case 'lift': wood(62, 0.14); break;
      case 'place': wood(55, 0.24); break;
      case 'buy': wood(55, 0.22); bells([74, 81], 0.09, 0.12); break;
      case 'upgrade': {
        this.climb = { step: at - this.climb.at < 1.6 ? Math.min(7, this.climb.step + 1) : 0, at };
        this.bell(bus, at, [74, 76, 78, 81, 83, 86, 88, 90][this.climb.step] ?? 74, 0.12, 0.9);
        break;
      }
      case 'milestone': bells([74, 78, 81, 86], 0.09); break;
      case 'paint': this.brush(bus, at, 0.2, 2400, 0.3, 0.7, 0.07); break;
      case 'depart':
        // A two-note horn, far away.
        for (const [pitch, level] of [[57, 0.1], [62, 0.08], [66, 0.06]] as const) this.tone(bus, { at, pitch, level, rise: 0.18, fade: 1.5, type: 'triangle', cut: 1000, room: 0.9 });
        break;
      case 'arrive': bells([69, 74], 0.24, 0.15); break;
      case 'common': bells([74, 78], 0.12); break;
      case 'uncommon': bells([74, 78, 81], 0.12); break;
      case 'rare': bells([69, 74, 78, 81, 85], 0.13); break;
      case 'legendary': bells([62, 69, 74, 78, 81, 86, 90, 93], 0.16, 0.18); break;
      case 'secret': bells([66, 73, 78, 85], 0.15, 0.17); break;
      case 'visitor': for (const p of [50, 57, 60]) this.tone(bus, { at, pitch: p, level: 0.1, rise: 0.9, fade: 2.6, type: 'triangle', cut: 700, room: 0.8 }); break;
      case 'won': bells([74, 78, 83, 86], 0.14, 0.15); break;
      case 'lost': bells([69, 66, 62], 0.24, 0.13); break;
    }
  }
}

/** Keeps the band and the rails playing, and starts only after the first click. */
export class Sound {
  private ctx: AudioContext | null = null;
  private player: Player | null = null;
  private readonly composer = new Composer(Math.random);
  private phraseAt = 0;
  private railAt = 0;
  private volumes: { readonly music: number; readonly effects: number };

  constructor(volumes: { readonly music: number; readonly effects: number }, private readonly mood: () => Mood) {
    this.volumes = volumes;
  }

  /** Call from a click or key press. */
  wake(): void {
    if (this.ctx) {
      // Phones start silent and go quiet after a call or a lock.
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return; // No sound device. The game plays on in silence.
    }
    this.player = new Player(this.ctx);
    this.phraseAt = this.ctx.currentTime + 0.6;
    this.railAt = this.ctx.currentTime + 0.4;
    this.applyVolumes(2.5);
    setInterval(() => this.schedule(), 400);
    this.schedule();
  }

  setVolumes(volumes: { readonly music: number; readonly effects: number }): void {
    this.volumes = volumes;
    this.applyVolumes(0.15);
  }

  private applyVolumes(seconds: number): void {
    const { ctx, player } = this;
    if (!ctx || !player) return;
    player.music.gain.setTargetAtTime(this.volumes.music ** 1.5, ctx.currentTime, seconds / 3);
    player.effects.gain.setTargetAtTime(this.volumes.effects ** 1.5, ctx.currentTime, 0.05);
  }

  /** Falls silent while the page is hidden. */
  setHidden(hidden: boolean): void {
    void (hidden ? this.ctx?.suspend() : this.ctx?.resume())?.catch(() => undefined);
  }

  play(name: Effect, after = 0): void {
    if (this.ctx?.state !== 'running' || this.volumes.effects === 0) return;
    this.player?.effect(name, this.ctx.currentTime + 0.01 + after);
  }

  private schedule(): void {
    const { ctx, player } = this;
    if (!ctx || !player || ctx.state !== 'running') return;
    const until = ctx.currentTime + 1;
    const mood = this.mood();
    // After a stall, pick up from now instead of rushing to catch up.
    if (this.phraseAt < ctx.currentTime - 1) this.phraseAt = ctx.currentTime + 0.2;
    if (this.railAt < ctx.currentTime) this.railAt = ctx.currentTime + 0.2;
    while (this.phraseAt < until) {
      if (this.volumes.music > 0) for (const note of this.composer.phrase(mood)) player.note(note, this.phraseAt + note.step * STEP_SECONDS);
      this.phraseAt += STEPS * STEP_SECONDS;
    }
    while (this.railAt < until) {
      if (this.volumes.effects > 0) player.rail(this.railAt, mood.travelling);
      this.railAt += mood.travelling ? STEP_SECONDS * 2 : STEP_SECONDS * 4;
    }
  }
}
