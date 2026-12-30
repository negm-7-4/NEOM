import type { Beat } from '../engine/director/film';
import type { Pulse } from '../engine/Experience';
import { bell, createHall, depth, glint, pad, swell, type Bus } from './instruments';

// D flat major throughout. Notes are MIDI numbers.
const Db9 = [37, 56, 60, 63, 65];
const Bbm9 = [34, 53, 56, 60, 61];
const Gb9 = [30, 54, 58, 61, 65];
const Ab6 = [32, 53, 56, 60, 63];
const Ebm9 = [39, 54, 58, 61, 65];
const Fm7 = [29, 56, 60, 63, 65];
const OPEN = [37, 49, 56];

/** Chord changes as fractions of the film, so the harmony stretches with the configured duration. */
const PROGRESSION: [number, number[], number][] = [
  [0.0, OPEN, 0.5],
  [0.14, Db9, 0.75],
  [0.24, Bbm9, 0.85],
  [0.31, Gb9, 1.0],
  [0.4, Ab6, 1.0],
  [0.47, Fm7, 1.0],
  [0.54, Gb9, 1.05],
  [0.63, Bbm9, 0.85],
  [0.71, Ebm9, 0.85],
  [0.76, Gb9, 1.0],
  [0.84, Ab6, 0.8],
  [0.925, Db9, 1.1],
];
const CODA: number[][] = [Db9, Gb9, Bbm9, Ab6];
const CODA_CHORD_SECONDS = 11;

const PENTATONIC = [73, 75, 77, 80, 82, 85, 87, 89, 92, 94, 97];
/** The theme: [beats from start, note, velocity]. First heard broken into single notes, whole only at the end. */
const THEME: [number, number, number][] = [[0, 68, 0.8], [1, 73, 0.9], [2, 75, 0.7], [3, 77, 1.0], [5, 80, 0.8], [6, 77, 0.6], [7, 75, 0.7], [8, 73, 0.9], [10, 72, 0.6], [11, 73, 1.0]];

/**
 * Listens to the film and plays along. Harmony follows film time, particle sounds follow how much light is
 * actually in flight, and reveals land on the director's beats, so nothing drifts if a device runs slow.
 */
export class Score {
  private readonly context: AudioContext;
  private readonly master: GainNode;
  private readonly bus: Bus;
  private readonly level: number;
  private readonly timer: number;
  private chord = 0;
  private coda = 0;
  private codaAt = 0;
  /** When the chord now sounding will have faded. */
  private sounding = 0;
  private audible = false;
  private suspendTimer = 0;

  constructor(volume: number, private readonly pulse: () => Pulse, private readonly duration: () => number) {
    this.context = new AudioContext({ latencyHint: 'playback' });
    this.level = Math.min(1, Math.max(0, volume));
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    const limiter = this.context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.3;
    // The instruments are written quietly so chords never pile up into the limiter. This brings the whole
    // mix up to a level a phone speaker can carry.
    const lift = this.context.createGain();
    lift.gain.value = 2.3;
    this.master.connect(lift).connect(limiter).connect(this.context.destination);

    const dry = this.context.createGain();
    dry.gain.value = 0.75;
    dry.connect(this.master);
    const wet = createHall(this.context);
    const wetGain = this.context.createGain();
    wetGain.gain.value = 0.85;
    wet.connect(wetGain).connect(this.master);
    this.bus = { context: this.context, dry, wet };

    this.timer = window.setInterval(this.tick, 90);
    document.addEventListener('visibilitychange', this.visibility);
  }

  /** Must be called from a user gesture the first time. */
  setAudible(on: boolean): void {
    this.audible = on;
    window.clearTimeout(this.suspendTimer);
    const now = this.context.currentTime;
    if (on) void this.context.resume();
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? this.level : 0, now, on ? 0.5 : 0.25);
    if (!on) this.suspendTimer = window.setTimeout(() => void this.context.suspend(), 1600);
  }

  restart(): void {
    this.chord = 0;
    this.coda = 0;
  }

  onBeat(beat: Beat): void {
    if (!this.audible) return;
    const { bus } = this;
    const t = this.context.currentTime + 0.05;
    switch (beat) {
      case 'spark':
        bell(bus, t + 0.4, 89, 0.16, 0, 5);
        break;
      case 'awaken':
        [68, 75, 80].forEach((note, i) => bell(bus, t + i * 1.9, note, 0.08, (i - 1) * 0.4));
        break;
      case 'gather':
        swell(bus, t + 7, 7, 0.05);
        [73, 77].forEach((note, i) => bell(bus, t + i * 2.2, note, 0.1, i ? 0.3 : -0.3));
        break;
      case 'bloom':
        swell(bus, t + 3.2, 3.2, 0.09);
        depth(bus, t + 3.2, 0.3);
        [61, 68, 73, 77, 80].forEach((note, i) => bell(bus, t + 3.2 + i * 0.16, note, 0.12, -0.4 + i * 0.2, 5));
        break;
      case 'others':
        [65, 70, 73, 77, 82, 85].forEach((note, i) => bell(bus, t + i * 1.15, note, 0.075, i % 2 ? 0.45 : -0.45));
        break;
      case 'stems':
        [56, 61, 65].forEach((note, i) => bell(bus, t + i * 0.7, note, 0.09, 0));
        break;
      case 'leaves':
        swell(bus, t + 2.4, 2.4, 0.035);
        break;
      case 'ribbon':
        [80, 82, 85, 89, 87, 85, 82, 80, 77].forEach((note, i) => bell(bus, t + i * 0.92, note, 0.06, Math.sin(i * 1.3) * 0.5, 2.4));
        break;
      case 'reveal':
        swell(bus, t + 4.4, 4.4, 0.08);
        depth(bus, t + 4.4, 0.28);
        [54, 61, 66, 70, 73, 78].forEach((note, i) => bell(bus, t + 4.4 + i * 0.12, note, 0.1, -0.5 + i * 0.2, 6));
        break;
      case 'words':
        THEME.slice(0, 4).forEach(([at, note, velocity]) => bell(bus, t + 0.5 + at * 1.1, note, velocity * 0.085, 0, 5));
        break;
      case 'finale':
        swell(bus, t + 3, 3, 0.08);
        depth(bus, t + 3, 0.34);
        THEME.forEach(([at, note, velocity]) => bell(bus, t + 3 + at * 0.62, note, velocity * 0.13, Math.sin(at) * 0.2, 6));
        break;
    }
  }

  onTouch(flower: number, opening: boolean): void {
    if (!this.audible) return;
    const t = this.context.currentTime + 0.01;
    const root = PENTATONIC[(flower * 3) % 7] as number;
    bell(this.bus, t, root - 12, 0.13, 0);
    bell(this.bus, t + 0.14, root + (opening ? 0 : -5), 0.09, 0.2);
  }

  /** A low note where the water was touched, and the ring passing over the lights. */
  onWater(): void {
    if (!this.audible) return;
    const t = this.context.currentTime + 0.01;
    bell(this.bus, t, 49, 0.14, 0, 5);
    [80, 85, 87, 92, 97].forEach((note, i) => glint(this.bus, t + 0.35 + i * 0.32, note, 0.02 - i * 0.003, (i % 2 ? 1 : -1) * (0.2 + i * 0.15)));
  }

  onStars(open: boolean): void {
    if (!this.audible) return;
    const t = this.context.currentTime + 0.05;
    if (open) {
      swell(this.bus, t + 3.6, 3.6, 0.05);
      [61, 68, 73, 75, 77, 80, 85, 89, 92].forEach((note, i) => bell(this.bus, t + i * 0.42, note, 0.085, -0.6 + i * 0.15, 5));
    } else [85, 80, 77, 73].forEach((note, i) => bell(this.bus, t + i * 0.3, note, 0.06, 0.3 - i * 0.2));
  }

  dispose(): void {
    window.clearInterval(this.timer);
    window.clearTimeout(this.suspendTimer);
    document.removeEventListener('visibilitychange', this.visibility);
    void this.context.close();
  }

  private readonly tick = (): void => {
    const pulse = this.pulse();
    const running = this.audible && this.context.state === 'running';
    const now = this.context.currentTime;

    if (pulse.phase === 'film') {
      // After a skip, join the harmony where the film is instead of playing every missed chord.
      const place = pulse.time / this.duration();
      let due = -1;
      while (this.chord < PROGRESSION.length && (PROGRESSION[this.chord] as [number, number[], number])[0] <= place) due = this.chord++;
      // Sound switched on in the middle of a chord, or a film running slower than it was written, must not
      // leave a hole: whatever harmony the film is in gets played again.
      if (due < 0 && now > this.sounding + 0.6) due = this.chord - 1;
      if (due >= 0 && running) {
        const [from, notes, level] = PROGRESSION[due] as [number, number[], number];
        const until = PROGRESSION[due + 1]?.[0] ?? 1.02;
        const length = Math.max(3, (Math.min(until, 1.02) - Math.max(from, place)) * this.duration());
        pad(this.bus, now + 0.05, length, notes, level * 0.34);
        this.sounding = now + length;
      }
      this.codaAt = 0;
    } else if (pulse.phase === 'final' && running) {
      if (this.codaAt === 0) this.codaAt = now + 2;
      if (now > this.codaAt - 0.5) {
        pad(this.bus, this.codaAt, CODA_CHORD_SECONDS, CODA[this.coda % CODA.length] as number[], 0.27);
        if (this.coda % 2 === 1) THEME.slice(0, 5).forEach(([at, note, velocity]) => bell(this.bus, this.codaAt + 2 + at * 1.05, note, velocity * 0.05, Math.sin(at * 2) * 0.35, 5));
        this.coda++;
        this.codaAt += CODA_CHORD_SECONDS;
      }
    }

    if (running) {
      // About eleven ticks a second; at full flight, two in three of them sound.
      const chance = pulse.flight * 0.66;
      if (Math.random() < chance) {
        const note = (PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] as number) + (Math.random() < 0.4 ? 12 : 0);
        glint(this.bus, now + Math.random() * 0.09, note, 0.008 + Math.random() * 0.014 * pulse.flight, Math.random() * 1.6 - 0.8);
      }
    }
  };

  private readonly visibility = (): void => {
    if (!this.audible) return;
    if (document.hidden) void this.context.suspend();
    else void this.context.resume();
  };
}
