import type { DeckId, Track, TransitionType } from '../types';
import { volumes } from './curves';
import { playPad, type PadName } from './pads';
import { STEM_CHANNELS } from './stems';
import { planSync } from './sync';

const BASS_HZ = 120;
export const EQ_BANDS = [60, 230, 910, 3600, 14000];
export const EQ_PRESETS: Record<string, number[]> = {
  Normal: [0, 0, 0, 0, 0],
  'Bass Boost': [7, 5, 0, 0, 1],
  Pop: [-1, 2, 4, 2, -1],
  Rock: [5, 2, -2, 3, 4],
  Vocal: [-3, -1, 4, 3, 0],
};
const BASS_CUT_DB = -24;
const RATE_RETURN = 8;

interface Ramp {
  start: number;
  end: number;
  from: number;
}

interface Deck {
  bass: BiquadFilterNode;
  volume: GainNode;
  source: AudioBufferSourceNode | null;
  buffer: AudioBuffer | null;
  track: Track | null;
  anchorTime: number;
  anchorPos: number;
  rate: number;
  ramp: Ramp | null;
}

export interface MixState {
  from: DeckId;
  to: DeckId;
  start: number;
  end: number;
  manual: boolean;
}

const other = (id: DeckId): DeckId => (id === 'A' ? 'B' : 'A');
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const power = (x: number) => Math.sin((clamp(x, 0, 1) * Math.PI) / 2);

function hold(param: AudioParam, value: number, time: number) {
  param.cancelScheduledValues(0);
  param.setValueAtTime(value, time);
}

export class AudioEngine {
  readonly ctx = new AudioContext();
  /** Se incrementa cada vez que una mezcla entrega el mando al otro deck */
  handovers = 0;
  active: DeckId = 'A';
  mix: MixState | null = null;
  fader = 0;
  /** Se llama cuando la pista activa termina sin mezcla */
  onEnded: () => void = () => {};

  private decks: Record<DeckId, Deck> = { A: this.createDeck(), B: this.createDeck() };
  private echoNodes: AudioNode[] = [];
  // Cadena maestra: decks -> EQ -> compresor -> volumen (sleep timer) -> salida
  private input = this.ctx.createGain();
  private bands = EQ_BANDS.map((hz, i) => {
    const filter = this.ctx.createBiquadFilter();
    filter.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
    filter.frequency.value = hz;
    filter.Q.value = 1;
    return filter;
  });
  private compressor = this.ctx.createDynamicsCompressor();
  private output = this.ctx.createGain();
  private djFilter = this.ctx.createBiquadFilter();
  private dry = this.ctx.createGain();
  private voiceless = this.ctx.createGain();
  karaoke = false;
  focus = 0;
  private focused = this.ctx.createGain();
  private stemLevels = [1, 1, 1, 1];
  private stemRacks = new WeakMap<AudioBufferSourceNode, { gains: GainNode[]; nodes: AudioNode[] }>();
  readonly analyser = this.ctx.createAnalyser();
  private loop: { start: number; end: number; beats: number } | null = null;

  constructor() {
    const chain: AudioNode[] = [this.djFilter, ...this.bands, this.compressor, this.output, this.ctx.destination];
    chain.slice(1).forEach((node, i) => chain[i].connect(node));
    this.decks.A.volume.connect(this.input);
    this.decks.B.volume.connect(this.input);
    this.setNormalizer(true);
    this.connectKaraoke();
    this.connectFocus();
    this.setFilter(0);
    this.analyser.fftSize = 256;
    this.output.connect(this.analyser);
  }

  setEq(gains: number[]) {
    this.bands.forEach((band, i) => band.gain.setTargetAtTime(gains[i] ?? 0, this.ctx.currentTime, 0.05));
  }

  setNormalizer(on: boolean) {
    const now = this.ctx.currentTime;
    this.compressor.threshold.setValueAtTime(on ? -18 : 0, now);
    this.compressor.ratio.setValueAtTime(on ? 4 : 1, now);
    this.compressor.knee.setValueAtTime(on ? 12 : 0, now);
  }

  /**
   * Karaoke: la voz suele ir al centro, así que restar un canal del otro la atenúa.
   * Los graves se conservan aparte. Solo funciona con canciones estéreo.
   */
  private connectKaraoke() {
    this.input.channelCount = 2;
    this.input.channelCountMode = 'explicit';
    this.input.connect(this.dry).connect(this.djFilter);
    const splitter = this.ctx.createChannelSplitter(2);
    const invert = this.ctx.createGain();
    const difference = this.ctx.createGain();
    const high = this.ctx.createBiquadFilter();
    const low = this.ctx.createBiquadFilter();
    high.type = 'highpass';
    low.type = 'lowpass';
    high.frequency.value = low.frequency.value = 150;
    invert.gain.value = -1;
    this.input.connect(splitter);
    splitter.connect(difference, 0);
    splitter.connect(invert, 1);
    invert.connect(difference);
    difference.connect(high).connect(this.voiceless);
    this.input.connect(low).connect(this.voiceless);
    this.voiceless.connect(this.djFilter);
    this.voiceless.gain.value = 0;
  }

  setKaraoke(on: boolean) {
    this.karaoke = on;
    if (on) this.focus = 0;
    this.route();
  }

  /** Enfoque vocal: 0 normal, 1 solo el centro en el rango de la voz */
  setFocus(value: number) {
    this.focus = value;
    if (value > 0) this.karaoke = false;
    this.route();
  }

  private route() {
    const now = this.ctx.currentTime;
    this.dry.gain.setTargetAtTime(this.karaoke ? 0 : 1 - this.focus, now, 0.05);
    this.voiceless.gain.setTargetAtTime(this.karaoke ? 1 : 0, now, 0.05);
    this.focused.gain.setTargetAtTime(this.focus * 1.4, now, 0.05);
  }

  /** Suma L+R (el centro) y deja pasar de 300 a 3400 Hz */
  private connectFocus() {
    const splitter = this.ctx.createChannelSplitter(2);
    const center = this.ctx.createGain();
    center.gain.value = 0.5;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.sqrt(300 * 3400);
    band.Q.value = band.frequency.value / (3400 - 300);
    this.input.connect(splitter);
    splitter.connect(center, 0);
    splitter.connect(center, 1);
    center.connect(band).connect(this.focused).connect(this.djFilter);
    this.focused.gain.value = 0;
  }

  // ---- Pistas separadas ----
  private connectSource(source: AudioBufferSourceNode, target: AudioNode) {
    if (source.buffer?.numberOfChannels !== STEM_CHANNELS) {
      source.connect(target);
      return;
    }
    const splitter = this.ctx.createChannelSplitter(STEM_CHANNELS);
    source.connect(splitter);
    const nodes: AudioNode[] = [splitter];
    const gains = this.stemLevels.map((level, stem) => {
      const merger = this.ctx.createChannelMerger(2);
      const gain = this.ctx.createGain();
      splitter.connect(merger, stem * 2, 0);
      splitter.connect(merger, stem * 2 + 1, 1);
      gain.gain.value = level;
      merger.connect(gain).connect(target);
      nodes.push(merger, gain);
      return gain;
    });
    this.stemRacks.set(source, { gains, nodes });
  }

  private disconnectSource(source: AudioBufferSourceNode) {
    source.disconnect();
    this.stemRacks.get(source)?.nodes.forEach((node) => node.disconnect());
  }

  get stemBuffer(): AudioBuffer | null {
    const buffer = this.decks[this.active].buffer;
    return buffer?.numberOfChannels === STEM_CHANNELS ? buffer : null;
  }

  setStemLevels(levels: number[]) {
    this.stemLevels = [...levels];
    const source = this.decks[this.active].source;
    const rack = source && this.stemRacks.get(source);
    rack?.gains.forEach((gain, i) => gain.gain.setTargetAtTime(levels[i], this.ctx.currentTime, 0.02));
  }

  /** Cambia el audio de la pista actual sin perder posición, velocidad ni loop */
  replaceBuffer(buffer: AudioBuffer) {
    const deck = this.decks[this.active];
    if (!deck.source || this.mix) return;
    this.anchor(deck);
    deck.buffer = buffer;
    this.restartLoop(deck, Math.min(deck.anchorPos, buffer.duration - 0.05));
  }

  pad(name: PadName) {
    playPad(this.ctx, this.djFilter, name);
  }

  /** Filtro DJ: -1 solo graves, 0 sin efecto, 1 solo agudos */
  setFilter(value: number) {
    const high = value > 0;
    this.djFilter.type = high ? 'highpass' : 'lowpass';
    const hz = high ? 20 * 200 ** value : 20000 * 100 ** value;
    this.djFilter.frequency.setTargetAtTime(value === 0 ? 20000 : hz, this.ctx.currentTime, 0.02);
  }

  get loopBeats(): number | null {
    return this.loop?.beats ?? null;
  }

  private anchor(deck: Deck) {
    const now = this.ctx.currentTime;
    const rate = this.rateAt(deck, now);
    Object.assign(deck, { anchorPos: this.positionAt(deck, now), anchorTime: now, rate, ramp: null });
  }

  /** Repite los próximos `beats` golpes; null sale del loop */
  setLoop(beats: number | null) {
    const deck = this.decks[this.active];
    if (!deck.source || !deck.buffer || this.mix) return;
    this.anchor(deck);
    if (beats === null) {
      this.loop = null;
      deck.source.loop = false;
      return;
    }
    const beat = 60 / (deck.track?.bpm ?? 120);
    const start = this.loop?.start ?? deck.anchorPos;
    const end = Math.min(deck.buffer.duration, start + beats * beat);
    this.loop = { start, end, beats };
    Object.assign(deck.source, { loopStart: start, loopEnd: end, loop: true });
    // Si el loop se acortó y ya quedamos fuera, vuelve al inicio
    if (deck.anchorPos >= end) this.restartLoop(deck, start);
  }

  private restartLoop(deck: Deck, position: number) {
    const loop = this.loop;
    this.start(this.active, this.ctx.currentTime, position, deck.rate);
    this.loop = loop;
    if (deck.source && loop) Object.assign(deck.source, { loopStart: loop.start, loopEnd: loop.end, loop: true });
  }

  get speed(): number {
    return this.rateAt(this.decks[this.active], this.ctx.currentTime);
  }

  setSpeed(rate: number) {
    const deck = this.decks[this.active];
    if (!deck.source || this.mix) return;
    this.anchor(deck);
    deck.rate = rate;
    hold(deck.source.playbackRate, rate, this.ctx.currentTime);
  }

  /** Volumen de salida de 0 a 1, usado por el temporizador de apagado */
  setOutput(value: number) {
    this.output.gain.setTargetAtTime(value, this.ctx.currentTime, 0.1);
  }

  private createDeck(): Deck {
    const bass = this.ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = BASS_HZ;
    const volume = this.ctx.createGain();
    bass.connect(volume);
    return { bass, volume, source: null, buffer: null, track: null, anchorTime: 0, anchorPos: 0, rate: 1, ramp: null };
  }

  private rateAt(deck: Deck, t: number): number {
    const r = deck.ramp;
    if (!r || t <= r.start) return deck.rate;
    if (t >= r.end) return 1;
    return r.from + ((1 - r.from) * (t - r.start)) / (r.end - r.start);
  }

  private positionAt(deck: Deck, t: number): number {
    if (!deck.source || t <= deck.anchorTime) return deck.anchorPos;
    const r = deck.ramp;
    let pos = deck.anchorPos;
    if (!r) {
      pos += (t - deck.anchorTime) * deck.rate;
    } else {
      pos += Math.max(0, Math.min(t, r.start) - deck.anchorTime) * deck.rate;
      const length = r.end - r.start;
      const u = clamp(t - r.start, 0, length);
      pos += r.from * u + ((1 - r.from) * u * u) / (2 * length);
      pos += Math.max(0, t - r.end);
    }
    const loop = this.loop;
    if (loop && deck === this.decks[this.active] && pos >= loop.end) {
      pos = loop.start + ((pos - loop.start) % (loop.end - loop.start));
    }
    return Math.min(pos, deck.buffer?.duration ?? 0);
  }

  get track(): Track | null {
    return this.decks[this.active].track;
  }

  get position(): number {
    return this.positionAt(this.decks[this.active], this.ctx.currentTime);
  }

  /** Segundos reales que faltan para que termine la pista activa */
  get remaining(): number {
    const deck = this.decks[this.active];
    if (!deck.source || !deck.buffer) return Infinity;
    return (deck.buffer.duration - this.position) / this.rateAt(deck, this.ctx.currentTime);
  }

  get playing(): boolean {
    return this.ctx.state === 'running' && this.decks[this.active].source !== null;
  }

  private release(deck: Deck) {
    const source = deck.source;
    if (!source) return;
    deck.source = null;
    source.onended = null;
    source.stop();
    this.disconnectSource(source);
  }

  private clearEcho() {
    this.echoNodes.forEach((node) => node.disconnect());
    this.echoNodes = [];
  }

  private start(id: DeckId, when: number, offset: number, rate: number) {
    const deck = this.decks[id];
    if (!deck.buffer) return;
    this.release(deck);
    if (id === this.active) this.loop = null;
    const source = this.ctx.createBufferSource();
    source.buffer = deck.buffer;
    source.playbackRate.setValueAtTime(rate, when);
    this.connectSource(source, deck.bass);
    source.onended = () => {
      if (deck.source !== source) return;
      this.disconnectSource(source);
      deck.source = null;
      deck.anchorPos = 0;
      if (this.mix) this.finishMix();
      else if (id === this.active) this.onEnded();
    };
    source.start(when, offset);
    Object.assign(deck, { source, anchorTime: when, anchorPos: offset, rate, ramp: null });
  }

  /** Carga y reproduce una pista desde cero (corta cualquier mezcla). */
  async load(track: Track, buffer: AudioBuffer, offset = 0) {
    if (this.decks[this.active].track?.id !== track.id) this.stemLevels = [1, 1, 1, 1];
    this.stop();
    const deck = this.decks[this.active];
    Object.assign(deck, { track, buffer });
    hold(deck.volume.gain, 1, this.ctx.currentTime);
    hold(deck.bass.gain, 0, this.ctx.currentTime);
    this.fader = this.active === 'A' ? 0 : 1;
    await this.ctx.resume();
    this.start(this.active, this.ctx.currentTime, clamp(offset, 0, buffer.duration - 0.1), 1);
  }

  stop() {
    this.mix = null;
    this.loop = null;
    this.clearEcho();
    this.release(this.decks.A);
    this.release(this.decks.B);
  }

  async togglePause() {
    if (this.ctx.state === 'running') await this.ctx.suspend();
    else await this.ctx.resume();
  }

  seek(seconds: number) {
    const { track, buffer } = this.decks[this.active];
    if (track && buffer) void this.load(track, buffer, seconds);
  }

  dispose() {
    this.stop();
    void this.ctx.close();
  }

  startMix(
    track: Track,
    buffer: AudioBuffer,
    type: TransitionType,
    seconds: number,
    at?: { out: number; in: number },
  ): boolean {
    const from = this.active;
    const to = other(from);
    const out = this.decks[from];
    const inc = this.decks[to];
    if (this.mix || !out.source || !out.track || !out.buffer) return false;

    this.setLoop(null);
    const now = this.ctx.currentTime;
    const outRate = this.rateAt(out, now);
    const outPos = this.positionAt(out, now);
    Object.assign(out, { anchorPos: outPos, anchorTime: now, rate: outRate, ramp: null });
    hold(out.source.playbackRate, outRate, now);

    const plan = planSync(out.track.bpm ? out.track.bpm * outRate : null, track.bpm);
    let startAt = now + 0.05;
    let offset = at?.in ?? 0;
    if (at && at.out - outPos > 0.02) {
      // Punto elegido en el editor (ya viene ajustado al beat)
      startAt = now + (at.out - outPos) / outRate;
    } else if (plan.synced && out.track.bpm && track.bpm) {
      // Alinea el primer beat de la entrante con el siguiente beat de la saliente
      const beat = 60 / out.track.bpm;
      const next = out.track.beatOffset + Math.ceil((outPos + 0.05 * outRate - out.track.beatOffset) / beat) * beat;
      startAt = now + (next - outPos) / outRate;
      if (!at) offset = track.beatOffset;
    }

    const available = (out.buffer.duration - outPos) / outRate - (startAt - now);
    const length = Math.min(seconds, available, (buffer.duration - offset) / plan.rate);
    if (length < 0.5) return false;
    const end = startAt + length;
    const middle = startAt + length / 2;
    const half = Math.min(1, length / 2);

    Object.assign(inc, { track, buffer });
    const beats = Math.max(2, Math.round((length * (out.track.bpm ?? 120) * outRate) / 60));
    const points = Math.min(8000, Math.max(128, Math.round(length * 200)));
    const curve = (side: 'out' | 'in') =>
      Float32Array.from({ length: points }, (_, i) => volumes(type, i / (points - 1), beats)[side]);
    hold(inc.volume.gain, 0, now);
    inc.volume.gain.setValueCurveAtTime(curve('in'), startAt, length);
    hold(out.volume.gain, 1, now);
    hold(out.bass.gain, 0, now);
    hold(inc.bass.gain, type === 'bass' ? BASS_CUT_DB : 0, now);

    if (type === 'echo') {
      this.addEcho(out, out.track.bpm, startAt, middle, end);
    } else {
      out.volume.gain.setValueCurveAtTime(curve('out'), startAt, length);
    }
    if (type === 'bass') {
      out.bass.gain.setValueAtTime(0, middle - half);
      out.bass.gain.linearRampToValueAtTime(BASS_CUT_DB, middle + half);
      inc.bass.gain.setValueAtTime(BASS_CUT_DB, middle - half);
      inc.bass.gain.linearRampToValueAtTime(0, middle + half);
    }

    this.start(to, startAt, offset, plan.rate);
    const source = inc.source as AudioBufferSourceNode | null;
    if (source) {
      source.playbackRate.setValueAtTime(plan.rate, end);
      source.playbackRate.linearRampToValueAtTime(1, end + RATE_RETURN);
      inc.ramp = { from: plan.rate, start: end, end: end + RATE_RETURN };
    }
    this.mix = { from, to, start: startAt, end, manual: false };
    return true;
  }

  private addEcho(out: Deck, bpm: number | null, start: number, middle: number, end: number) {
    const send = this.ctx.createGain();
    const delay = this.ctx.createDelay(2);
    const filter = this.ctx.createBiquadFilter();
    const feedback = this.ctx.createGain();
    const wet = this.ctx.createGain();
    delay.delayTime.value = bpm ? Math.min(1, 45 / bpm) : 0.375;
    filter.type = 'highpass';
    filter.frequency.value = 300;
    feedback.gain.value = 0.5;
    out.bass.connect(send).connect(delay).connect(filter).connect(feedback).connect(delay);
    filter.connect(wet).connect(this.input);

    hold(send.gain, 0, this.ctx.currentTime);
    send.gain.setValueAtTime(0, start);
    send.gain.linearRampToValueAtTime(0.8, middle);
    send.gain.linearRampToValueAtTime(0, middle + 0.2);
    out.volume.gain.setValueAtTime(1, middle);
    out.volume.gain.linearRampToValueAtTime(0, middle + 0.2);
    wet.gain.setValueAtTime(1, middle);
    wet.gain.linearRampToValueAtTime(0, end);
    this.echoNodes = [send, delay, filter, feedback, wet];
  }

  /** Progreso de la mezcla, 0 a 1 */
  get progress(): number {
    const m = this.mix;
    return m ? clamp((this.ctx.currentTime - m.start) / (m.end - m.start), 0, 1) : 0;
  }

  get faderView(): number {
    const m = this.mix;
    if (!m || m.manual) return this.fader;
    return m.to === 'B' ? this.progress : 1 - this.progress;
  }

  /** Durante una mezcla, el usuario toma el control del crossfader. */
  setFader(value: number) {
    const m = this.mix;
    if (!m) return;
    this.fader = clamp(value, 0, 1);
    const now = this.ctx.currentTime;
    if (!m.manual) {
      m.manual = true;
      this.clearEcho();
    }
    for (const id of ['A', 'B'] as const) {
      const deck = this.decks[id];
      const gain = power(id === 'A' ? 1 - this.fader : this.fader);
      hold(deck.volume.gain, gain, now);
      hold(deck.bass.gain, 0, now);
    }
    if (this.fader === (m.to === 'B' ? 1 : 0)) this.finishMix();
  }

  /** Debe llamarse periódicamente. Devuelve true si cambió la pista activa. */
  tick(): boolean {
    if (this.mix && !this.mix.manual && this.ctx.currentTime >= this.mix.end) {
      this.finishMix();
      return true;
    }
    return false;
  }

  private finishMix() {
    const m = this.mix;
    if (!m) return;
    this.mix = null;
    this.release(this.decks[m.from]);
    Object.assign(this.decks[m.from], { buffer: null, track: null, anchorPos: 0, ramp: null, rate: 1 });
    this.clearEcho();
    const now = this.ctx.currentTime;
    hold(this.decks[m.to].volume.gain, 1, now);
    hold(this.decks[m.to].bass.gain, 0, now);
    this.active = m.to;
    this.handovers++;
    this.fader = m.to === 'A' ? 0 : 1;
  }
}
