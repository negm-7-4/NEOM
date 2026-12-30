export type QualityTier = 'low' | 'medium' | 'high';

export interface QualitySettings {
  tier: QualityTier;
  /** Points shared by every formation: roses, stems, leaves, paper, ribbon. */
  particles: number;
  dust: number;
  /** Lights on the water and stars in the last scene. */
  sea: number;
  fallingPetals: number;
  /** Petal grid resolution [across, along] for the first rose and for the others. */
  heroGrid: [number, number];
  petalGrid: [number, number];
  petalsPerRose: number;
  gypsophila: number;
  shadowSize: number;
  shadowTaps: number;
  /**
   * Shadow, reflection and picture each draw the whole bouquet. At 2, shadow and reflection take turns, which
   * saves a third of the geometry and is at most one frame out of date.
   */
  secondaryEvery: 1 | 2;
  /** MSAA samples on the HDR target. */
  samples: number;
  depthOfField: boolean;
  dofTaps: number;
  /** Reflection resolution relative to the frame. 0 turns the water reflection off. */
  reflection: number;
  bloomLevels: number;
  maxPixelRatio: number;
  minPixelRatio: number;
}

const TIERS: Record<QualityTier, QualitySettings> = {
  high: {
    tier: 'high',
    particles: 90_000,
    dust: 1600,
    sea: 14_000,
    fallingPetals: 22,
    heroGrid: [26, 34],
    petalGrid: [16, 22],
    petalsPerRose: 38,
    gypsophila: 190,
    shadowSize: 2048,
    shadowTaps: 14,
    secondaryEvery: 1,
    samples: 4,
    depthOfField: true,
    dofTaps: 40,
    reflection: 0.5,
    bloomLevels: 6,
    maxPixelRatio: 2,
    minPixelRatio: 1,
  },
  medium: {
    tier: 'medium',
    particles: 48_000,
    dust: 900,
    sea: 9_000,
    fallingPetals: 16,
    heroGrid: [20, 26],
    petalGrid: [12, 16],
    petalsPerRose: 34,
    gypsophila: 132,
    shadowSize: 1536,
    shadowTaps: 9,
    secondaryEvery: 2,
    samples: 4,
    depthOfField: true,
    dofTaps: 22,
    reflection: 0.35,
    bloomLevels: 5,
    maxPixelRatio: 1.75,
    minPixelRatio: 0.85,
  },
  low: {
    tier: 'low',
    particles: 24_000,
    dust: 420,
    sea: 3_600,
    fallingPetals: 10,
    heroGrid: [14, 20],
    petalGrid: [9, 12],
    petalsPerRose: 30,
    gypsophila: 60,
    shadowSize: 1024,
    shadowTaps: 5,
    secondaryEvery: 2,
    samples: 2,
    depthOfField: false,
    dofTaps: 0,
    reflection: 0,
    bloomLevels: 4,
    maxPixelRatio: 1.5,
    minPixelRatio: 0.7,
  },
};

/** `?quality=low|medium|high` wins over detection: useful for testing and for support. */
function forcedTier(): QualityTier | null {
  const value = new URLSearchParams(window.location.search).get('quality');
  return value === 'low' || value === 'medium' || value === 'high' ? value : null;
}

/**
 * A starting guess only. AdaptiveQuality corrects it from measured frame times,
 * so a wrong guess costs a second or two, not the whole film.
 */
export function detectQuality(rendererName: string): QualitySettings {
  const forced = forcedTier();
  if (forced) return TIERS[forced];

  const gpu = rendererName.toLowerCase();
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 600;

  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return TIERS.low;

  if (touch || smallScreen) {
    const weak = cores <= 4 || memory <= 3 || /mali-(4|t|g3|g5[12])|adreno \(tm\) [3-5]\d\d|powervr/.test(gpu);
    return weak ? TIERS.low : TIERS.medium;
  }

  const integrated = /intel|uhd|iris|vega \d\b|radeon\(tm\) graphics/.test(gpu) && !/arc/.test(gpu);
  if (integrated || cores <= 4) return TIERS.medium;
  return TIERS.high;
}
