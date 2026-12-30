/**
 * Every value the story can change, in one flat object. GSAP writes it, the engine reads it, and nothing
 * else in the engine keeps time. Seek the timeline and the whole film is at that moment.
 */
export function createFilmState() {
  return {
    // Camera, described as framing instead of distance: how many world units the picture must contain.
    azimuth: -172,
    elevation: 5,
    frameHeight: 10,
    frameWidth: 2,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    /** On portrait screens, how far the subject sits above centre to leave room for words. */
    lift: 0,
    /** Distance from the target to the focal plane, towards the camera. */
    focusNear: 0,
    aperture: 0.6,

    // Light
    key: 0,
    keyAngle: 0,
    back: 0,
    ambient: 0,
    haze: 0,
    hazeWidth: 0.22,
    exposure: 1,
    bloom: 0.1,
    vignette: 0.55,
    fade: 1,
    finale: 0,

    // The first light
    spark: 0,
    sparkAngle: 0,
    sparkRadius: 0,
    sparkHeight: 0,
    sparkToRibbon: 0,
    sparkToHeart: 0,
    sparkReach: 1,

    // Particles
    awake: 0,
    calm: 0,
    dust: 0,

    // The first rose
    heroGather: 0,
    heroSolid: 0,
    heroOpen: 0,

    // The others
    gather: 0,
    solid: 0,
    open: 0,

    // What holds them together: g = particles arriving, r = surface revealed
    stemsG: 0,
    stemsR: 0,
    leavesG: 0,
    leavesR: 0,
    blossomsG: 0,
    blossomsR: 0,
    paperG: 0,
    paperR: 0,
    ribbonG: 0,
    ribbonR: 0,
    tag: 0,

    // World
    petals: 0,
    water: 0,
    /** Drops condensing on the petals. */
    dew: 0,
    /** The wave of lights that leaves the bouquet and reaches the horizon. */
    sea: 0,
    wind: 1,
    /** 0: light and shadow are concentrated on the first rose. 1: on the whole bouquet. */
    scope: 0,
  };
}

export type FilmState = ReturnType<typeof createFilmState>;
