import gsap from 'gsap';
import type { Vector3 } from 'three';
import type { ExperienceConfig } from '../../config/experience';
import { createFilmState, type FilmState } from './state';

export type CuePlace = 'opening' | 'left' | 'right' | 'final';

export interface Cue {
  id: string;
  text: string;
  place: CuePlace;
  from: number;
  /** Infinity: stays until replay. */
  to: number;
}

export type Beat = 'spark' | 'awaken' | 'gather' | 'bloom' | 'others' | 'stems' | 'leaves' | 'ribbon' | 'reveal' | 'words' | 'finale';

export interface Film {
  state: FilmState;
  /** Puts the whole film at this moment, in seconds. Works in any order, in either direction. */
  seek: (seconds: number) => void;
  dispose: () => void;
  /** Seconds, in film time. */
  duration: number;
  cues: Cue[];
  /** Story moments the score listens for. */
  beats: { at: number; beat: Beat }[];
}

/** Length the choreography below was written at. The configured duration stretches or compresses all of it. */
const WRITTEN_LENGTH = 88;

function messageCues(config: ExperienceConfig, from: number, to: number, finalAt: number, scale: number): Cue[] {
  const lines = config.mainMessages.filter((line) => line.trim());
  const slot = (to - from) / Math.max(lines.length, 1);
  const cues: Cue[] = lines.map((text, i) => ({
    id: `line-${i}`,
    text,
    place: i % 2 === 0 ? 'left' : 'right',
    from: (from + i * slot) * scale,
    to: (from + (i + 1) * slot - 0.9) * scale,
  }));
  cues.push({ id: 'final', text: config.finalMessage, place: 'final', from: finalAt * scale, to: Infinity });
  return cues;
}

/**
 * The film. One unbroken arc: the camera only ever travels in one direction around the subject, from
 * behind the first light to face to face with the finished bouquet. Each move uncovers something:
 *
 *   00–14  dolly in on a single point while the others wake
 *   14–36  a quarter orbit, climbing to look down into the opening heart
 *   36–55  pull back as the other flowers arrive; stems, leaves and paper follow
 *   55–66  push in on the hands' work: the spark ties the ribbon
 *   66–73  pull back for the first complete view
 *   73–88  hold still. words, then light
 */
export function directFilm(config: ExperienceConfig, hero: Vector3): Film {
  const state = createFilmState();
  state.targetX = hero.x;
  state.targetY = hero.y;
  state.targetZ = hero.z;
  state.spark = 0.55;
  state.dust = 0.25;
  state.haze = 0.0;

  const tl = gsap.timeline({ paused: true, defaults: { overwrite: false, lazy: false } });
  const move = (from: number, to: number, values: Partial<FilmState>, ease = 'sine.inOut'): void => {
    tl.to(state, { ...values, duration: to - from, ease }, from);
  };

  // Scene 01. The Beginning
  move(0, 1.6, { spark: 1.0 }, 'power2.out');
  move(0, 14, { frameHeight: 3.0, azimuth: -158 }, 'sine.inOut');
  move(3.5, 15, { awake: 1 }, 'power1.in');
  move(3, 12, { dust: 0.8, haze: 0.25 });
  move(0, 14, { aperture: 1.3 });

  // Scene 02. The First Bloom: the rose is complete as pure light before it is allowed to be solid
  move(13, 25.5, { heroGather: 1 }, 'none');
  move(13, 17, { sparkRadius: 1.35, sparkHeight: -0.35 });
  move(13, 33, { sparkAngle: Math.PI * 7 }, 'sine.inOut');
  move(17, 29, { sparkRadius: 1.0, sparkHeight: 0.95 }, 'sine.inOut');
  move(29, 34, { sparkRadius: 0.12, sparkHeight: 0.62 }, 'sine.inOut');
  move(13, 37, { azimuth: -84 }, 'sine.inOut');
  move(14, 28, { elevation: 47 }, 'sine.inOut');
  move(15, 22, { frameHeight: 3.3 });
  move(24, 32, { frameHeight: 2.6 });
  move(16, 26, { focusNear: 0.4 });
  move(20, 28, { back: 0.9, ambient: 0.3, haze: 0.5 });
  move(26.5, 35.5, { heroSolid: 1 }, 'none');
  move(26, 36, { key: 0.8, keyAngle: 0.15 });
  move(16, 27, { heroOpen: 0.72 }, 'sine.inOut');
  move(27, 39, { heroOpen: 1 }, 'sine.inOut');
  move(22, 32, { spark: 0.7, sparkReach: 1 });
  move(28, 36, { petals: 0.15 });
  move(30.5, 41, { dew: 1 }, 'none');

  // Scene 03. More Than One
  move(36, 48.5, { frameHeight: 9.6, frameWidth: 6.9, targetX: 0, targetY: 3.75, targetZ: 0, focusNear: 1.8 }, 'sine.inOut');
  move(34, 48, { elevation: 15 }, 'sine.inOut');
  move(37, 56, { azimuth: -22 }, 'sine.inOut');
  move(35, 46, { scope: 1, aperture: 0.85, hazeWidth: 0.36 });
  move(35, 46, { gather: 1 }, 'none');
  move(39.5, 49.5, { solid: 1 }, 'none');
  move(39, 53, { open: 1 }, 'sine.inOut');
  move(34, 49, { sparkRadius: 3.1, sparkHeight: -0.9, sparkAngle: Math.PI * 10.2, spark: 0.9 }, 'sine.inOut');
  move(43.5, 49.5, { stemsG: 1 }, 'none');
  move(45.5, 51, { stemsR: 1 }, 'power1.inOut');
  move(46, 51.5, { leavesG: 1, blossomsG: 1 }, 'none');
  move(48, 54, { leavesR: 1 }, 'power1.out');
  move(49.5, 55, { blossomsR: 1 }, 'power1.out');
  move(47.5, 52.5, { paperG: 1 }, 'none');
  move(49.5, 56, { paperR: 1 }, 'power1.inOut');
  move(39, 50, { key: 0.95, back: 1.1, ambient: 0.85, haze: 1.0, keyAngle: 0 });
  move(40, 54, { water: 1, petals: 0.6 });

  // The ribbon, seen close
  move(55, 60, { frameHeight: 3.9, frameWidth: 3.0, targetY: 1.95, targetZ: 0.35, elevation: 5, focusNear: 0.25 }, 'sine.inOut');
  move(56, 66, { azimuth: -3 }, 'sine.inOut');
  move(54.5, 58.5, { ambient: 1.7, key: 1.15, petals: 0.1 }); // the crew brings a lamp down to the hands
  move(66, 71, { ambient: 0.85, petals: 0.6 });
  move(54, 58, { sparkToRibbon: 1 }, 'sine.inOut');
  move(53.5, 58.5, { ribbonG: 1, aperture: 1.0 }, 'none');
  move(57.5, 66.5, { ribbonR: 1 }, 'none');
  move(64.5, 67, { tag: 1 }, 'power2.out');

  // The first complete view
  move(66.2, 73, { frameHeight: 8.5, frameWidth: 6.7, targetY: 3.55, targetZ: 0, elevation: 9.5, azimuth: 7, lift: 1, aperture: 0.7, focusNear: 2 }, 'sine.inOut');
  move(66.5, 72, { sparkToHeart: 1, spark: 0.55 }, 'sine.inOut');

  // Scene 04. The Personal Moment: everything grows quiet, then light travels across the flowers
  move(67, 74, { calm: 1, wind: 0.75 });
  move(66.5, 72, { key: 0.62, back: 0.95, haze: 0.85 });
  move(73, 82, { key: 0.9, keyAngle: -0.45 }, 'sine.inOut');

  // Scene 05. The Final Reveal: lit from the heart outward
  move(81, 87, { finale: 1, haze: 0.62, hazeWidth: 0.40, bloom: 0.15, back: 1.3 }, 'sine.inOut');
  move(81, 85, { spark: 0.95, petals: 1, wind: 1 });
  // ...and then the light leaves the bouquet and finds the rest of the world
  move(81.6, 88, { sea: 1 }, 'power1.in');
  move(80, 88, { frameHeight: 9.0, elevation: 7.6, exposure: 1.05 }, 'sine.inOut');

  const duration = config.animation.durationSeconds;
  const scale = duration / WRITTEN_LENGTH;

  const cues: Cue[] = [];
  if (config.openingMessage.trim()) cues.push({ id: 'opening', text: config.openingMessage, place: 'opening', from: 5 * scale, to: 12 * scale });
  cues.push(...messageCues(config, 73, 83.4, 84.4, scale));

  const beats: [number, Beat][] = [[0.2, 'spark'], [4, 'awaken'], [13, 'gather'], [26.5, 'bloom'], [35, 'others'], [44.5, 'stems'], [48, 'leaves'], [57.5, 'ribbon'], [67, 'reveal'], [73, 'words'], [81.5, 'finale']];
  return { state, seek: (t) => void tl.time(Math.min(t / scale, tl.duration())), dispose: () => void tl.kill(), duration, cues, beats: beats.map(([at, beat]) => ({ at: at * scale, beat })) };
}

/**
 * The same story for people who asked their device for less motion: three still compositions that dissolve
 * into one another through black. No camera travel, no flight of particles, the same words, the same ending.
 */
export function directStills(config: ExperienceConfig, hero: Vector3): Film {
  const state = createFilmState();
  Object.assign(state, { targetX: hero.x, targetY: hero.y, targetZ: hero.z, spark: 0.7, dust: 0.3, wind: 0.12, frameHeight: 6 } satisfies Partial<FilmState>);
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut', overwrite: false, lazy: false } });
  const move = (from: number, to: number, values: Partial<FilmState>): void => void tl.to(state, { ...values, duration: to - from }, from);
  const cut = (at: number, values: Partial<FilmState>): void => void tl.set(state, values, at);

  move(6.5, 8, { fade: 0 });
  cut(8, { azimuth: -40, elevation: 42, frameHeight: 3.4, heroGather: 1, heroSolid: 1, heroOpen: 1, awake: 1, calm: 1, key: 0.85, back: 1, ambient: 0.5, haze: 0.55, sparkHeight: 0.62, spark: 0.5, aperture: 1, focusNear: 0.4 });
  move(8.1, 11, { fade: 1 });
  move(15, 16.5, { fade: 0 });
  cut(16.5, {
    azimuth: 7, elevation: 9, frameHeight: 8.4, frameWidth: 6.7, targetX: 0, targetY: 3.55, targetZ: 0, focusNear: 2, lift: 1, scope: 1, hazeWidth: 0.4, haze: 0.9, key: 0.75, ambient: 0.8, aperture: 0.7,
    gather: 1, solid: 1, open: 1, stemsG: 1, stemsR: 1, leavesG: 1, leavesR: 1, blossomsG: 1, blossomsR: 1, paperG: 1, paperR: 1, ribbonG: 1, ribbonR: 1, tag: 1, water: 1, sparkToRibbon: 1, sparkToHeart: 1, petals: 0, dew: 1,
  });
  move(16.6, 20, { fade: 1 });
  move(31, 36, { finale: 1, sea: 1, haze: 0.62, key: 0.92, back: 1.3, spark: 0.95 });
  const cues: Cue[] = [];
  if (config.openingMessage.trim()) cues.push({ id: 'opening', text: config.openingMessage, place: 'opening', from: 1, to: 6 });
  cues.push(...messageCues(config, 20.5, 32, 33, 1));
  return { state, seek: (t) => void tl.time(Math.min(t, tl.duration())), dispose: () => void tl.kill(), duration: 37, cues, beats: [{ at: 0.2, beat: 'spark' }, { at: 8.5, beat: 'bloom' }, { at: 17, beat: 'reveal' }, { at: 31, beat: 'finale' }] };
}
