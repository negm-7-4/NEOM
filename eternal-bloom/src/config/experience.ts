/**
 * Everything personal lives in this file. Edit it, rebuild, send the link.
 * Nothing in the rendering engine needs to change.
 *
 * Text can be in any language. Arabic is supported throughout, including the
 * constellation: it is shaped by the browser, then turned into stars.
 *
 * Her real name and anything private should not be committed. Put those in `.env.local` (ignored by git) or in
 * the host's environment settings, as JSON with the same shape as below. Whatever is there wins:
 *
 *   VITE_PERSONAL='{"recipientName":"Layla","bouquet":{"tag":"FOR LAYLA"}}'
 */

export type RoseTone = 'burgundy' | 'crimson' | 'velvet' | 'luminous' | 'blush';

export interface ExperienceConfig {
  /** Her name. Used in the page title and written in the stars. Leave '' to keep it anonymous. */
  recipientName: string;

  /** Shown on the dark entry screen, before anything exists. One array item per line. */
  entry: { lines: string[]; begin: string; beginSilent: string };

  /** Scene 01: the only line while the first particles wake up. */
  openingMessage: string;

  /** Scene 04: spoken one at a time around the finished bouquet. Two lines read best. */
  mainMessages: string[];

  /** Scene 05: the sentence the whole film was built to deliver. */
  finalMessage: string;

  /** Handwritten under the final message once it has settled, one after another. The roses answer the first. [] for none. */
  afterword: string[];

  /** Optional handwritten sign-off under the final message. '' hides it. */
  signature: string;

  /** The hidden message: hold the bouquet and the stars write this. '' uses recipientName, then "You". */
  constellation: string;

  bouquet: {
    /** Roses in the arrangement, including the first one. 9 to 21. */
    roses: number;
    /** How the colour is distributed. Weights, not percentages. */
    tones: Partial<Record<RoseTone, number>>;
    /** Words on the paper tag. '' removes the tag. */
    tag: string;
    ribbon: string;
    /** Same seed, same bouquet. Change it to have another one arranged. */
    seed: number;
  };

  /** Accent for the glow at petal edges, dissolves and interface focus. */
  accentColor: string;

  sound: {
    /** false removes sound and its controls entirely. */
    available: boolean;
    /** 0 to 1. */
    volume: number;
  };

  animation: {
    /** Length of the film in seconds, from the first spark to the final frame. 60 to 120 works well. */
    durationSeconds: number;
  };
}

const defaults: ExperienceConfig = {
  recipientName: '',

  entry: {
    lines: ['Some things are too beautiful to simply be given.', 'They deserve to be created.'],
    begin: 'Begin with sound',
    beginSilent: 'Begin in silence',
  },

  openingMessage: 'Something beautiful is about to happen.',

  mainMessages: ['Not every beautiful thing can be explained.', 'Some are simply meant to be felt.'],

  finalMessage: 'Yours, forever. ♥',

  afterword: [],

  signature: '',

  constellation: '',

  bouquet: {
    roses: 17,
    tones: { burgundy: 2, crimson: 4, velvet: 6, luminous: 3, blush: 2 },
    tag: 'FOR YOU',
    ribbon: '#DCC8B8',
    seed: 214,
  },

  accentColor: '#FF6B9B',

  sound: { available: true, volume: 0.8 },

  animation: { durationSeconds: 88 },
};

type Personal = { [K in keyof ExperienceConfig]?: ExperienceConfig[K] extends unknown[] | string ? ExperienceConfig[K] : Partial<ExperienceConfig[K]> };

/** Groups such as `bouquet` are merged one level deep, so a private tag does not have to repeat the ribbon. */
function personalise(base: ExperienceConfig, personal: Personal): ExperienceConfig {
  return {
    ...base,
    ...personal,
    entry: { ...base.entry, ...personal.entry },
    bouquet: { ...base.bouquet, ...personal.bouquet },
    sound: { ...base.sound, ...personal.sound },
    animation: { ...base.animation, ...personal.animation },
  };
}

// vite.config.ts refuses to start on malformed JSON, so by the time this runs it is known to parse.
export const experience = personalise(defaults, JSON.parse(import.meta.env.VITE_PERSONAL || '{}') as Personal);
