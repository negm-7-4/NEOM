import type { QualitySettings } from '../../config/quality';

export interface QualityActions {
  setPixelRatio: (ratio: number) => void;
  /** Refresh shadows half as often. */
  restShadows: () => void;
  dropReflection: () => void;
  dropDepthOfField: () => void;
  thinParticles: (share: number) => void;
}

/** A decision needs this many frames, or this much time if frames are so slow that counting them would take too long. */
const WINDOW = 40;
const WINDOW_MS = 1100;
const FEWEST = 5;
const BUDGET_MS = 21; // a little under 50 fps

/**
 * Watches real frame times and gives things up in the order they are least missed: resolution first,
 * then how often shadows refresh, then the reflection, then lens blur, then particle count. It never climbs back, so quality settles
 * once instead of breathing during the film.
 */
export class AdaptiveQuality {
  ratio: number;
  private samples: number[] = [];
  private span = 0;
  private settle = 20;
  private stage = 0;

  constructor(private readonly quality: QualitySettings, private readonly actions: QualityActions) {
    this.ratio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
  }

  /** `milliseconds` is the unclamped time since the previous frame. */
  sample(milliseconds: number): void {
    if (milliseconds > 2000) return this.reset(); // the page was away, not slow
    if (this.settle-- > 0) return;
    this.samples.push(milliseconds);
    this.span += milliseconds;
    const enough = this.samples.length >= WINDOW || (this.span >= WINDOW_MS && this.samples.length >= FEWEST);
    if (!enough) return;
    const median = [...this.samples].sort((a, b) => a - b)[this.samples.length >> 1] as number;
    this.reset();
    if (median <= BUDGET_MS) return;

    const floor = Math.min(this.quality.minPixelRatio, this.ratio);
    const struggling = median > BUDGET_MS * 3; // under 16 fps: small steps would cost the whole film
    if (this.ratio > floor + 0.02) {
      const step = median > BUDGET_MS * 2 ? 0.66 : 0.84;
      this.ratio = struggling ? floor : Math.max(floor, this.ratio * step);
      this.actions.setPixelRatio(this.ratio);
      if (!struggling) return;
    }
    this.stage++;
    if (this.stage === 1) this.actions.restShadows();
    else if (this.stage === 2) this.actions.dropReflection();
    else if (this.stage === 3) this.actions.dropDepthOfField();
    else if (this.stage === 4) this.actions.thinParticles(0.55);
  }

  private reset(): void {
    this.samples = [];
    this.span = 0;
    this.settle = 4;
  }
}
