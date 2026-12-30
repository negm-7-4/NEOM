import gsap from 'gsap';
import { Color, MathUtils, Ray, Scene, Sphere, Vector2, Vector3, WebGLRenderer, type BufferGeometry, type Material, type Mesh, type Points, type Vector4 } from 'three';
import type { ExperienceConfig } from '../config/experience';
import { detectQuality, type QualitySettings } from '../config/quality';
import { Bouquet } from './botany/Bouquet';
import { arrangeBouquet, WATER_Y, type FlowerSpec } from './botany/layout';
import { RoseGarden } from './botany/RoseGarden';
import { CameraRig, type CameraInfluence } from './director/CameraRig';
import { directFilm, directStills, type Beat, type Cue, type Film } from './director/film';
import { Backdrop, createHazeUniforms } from './environment/Backdrop';
import { FallingPetals } from './environment/FallingPetals';
import { Water } from './environment/Water';
import { PointerInput } from './interaction/PointerInput';
import { Dust } from './particles/Dust';
import { Sea } from './particles/Sea';
import { ParticleField } from './particles/ParticleField';
import { Spark } from './particles/Spark';
import { Random } from './random';
import { AdaptiveQuality } from './render/AdaptiveQuality';
import { Pipeline, type Lens } from './render/Pipeline';
import { ShadowPass } from './render/ShadowPass';
import { registerChunks } from './shaders';
import { createSharedUniforms, TRAIL_LENGTH } from './uniforms';

export type Phase = 'entry' | 'film' | 'final';

export interface ExperienceEvents {
  onPhase: (phase: Phase) => void;
  onCue: (cue: Cue | null) => void;
  onStars: (open: boolean) => void;
  /** The GPU went away and did not come back. */
  onLost: () => void;
  onBeat?: (beat: Beat) => void;
  onTouch?: (flower: number, opening: boolean) => void;
  onWater?: () => void;
}

/** What the soundtrack follows. */
export interface Pulse {
  time: number;
  phase: Phase;
  /** 0 to 1: how much light is in flight right now. */
  flight: number;
  stars: number;
}

const WARM = new Color('#FFE4CC');
const ROSE = new Color('#FF9DBB');
const SKY = new Color('#6E6A86');
const EARTH = new Color('#4A1326');
const HAZE = new Color('#2C0912');
const BOUQUET_CENTER = new Vector3(0, 3.7, 0);
const STARS_HOLD_SECONDS = 14;
/** World units between the top of the bouquet and the top of the picture that a name may fill. */
const STARS_MAX_HEIGHT = 2.9;

const ramp = (progress: number, order: number, width: number): number => MathUtils.clamp((progress * (1 + width) - order) / width, 0, 1);
const smooth = (x: number): number => x * x * (3 - 2 * x);

/**
 * The engine. Owns the GPU, the clock and the story; knows nothing about React.
 * The interface calls a few verbs (begin, skip, replay, toggleStars) and listens to a few events.
 */
export class Experience {
  readonly quality: QualitySettings;
  private readonly renderer: WebGLRenderer;
  private readonly uniforms = createSharedUniforms();
  private readonly haze = createHazeUniforms();
  private readonly solids = new Scene();
  private readonly lights = new Scene();
  private readonly pipeline: Pipeline;
  private readonly shadows: ShadowPass;
  private readonly rig = new CameraRig();
  private readonly flowers: FlowerSpec[];
  private readonly garden: RoseGarden;
  private readonly bouquet: Bouquet;
  private readonly field: ParticleField;
  private readonly dust: Dust;
  private readonly sea: Sea;
  private readonly spark: Spark;
  private readonly petals: FallingPetals;
  private readonly water: Water;
  private readonly film: Film;
  private readonly pointer: PointerInput;
  private readonly adaptive: AdaptiveQuality;
  private readonly resizer: ResizeObserver;
  private readonly heroCenter: Vector3;

  private phase: Phase = 'entry';
  private time = 0;
  private clock = 0;
  private previous = 0;
  private frame = 0;
  private running = false;
  private prepared = false;
  private beatIndex = 0;
  private cue: Cue | null = null;
  private aspect = 1;
  private readonly size = new Vector2();

  private readonly influence: CameraInfluence = { azimuth: 0, elevation: 0, zoom: 1, parallaxX: 0, parallaxY: 0, sky: 0 };
  private readonly orbit = { azimuth: 0, elevation: 0, velocityX: 0, velocityY: 0, zoom: 1 };
  private readonly drag = new Vector2();
  private hovered = -1;
  private readonly ring = { x: 0, z: 0, at: -100 };
  private readonly touchPoint = new Vector3(0, -100, 0);
  /** Counts frames, so the expensive passes can take turns. */
  private turn = 0;
  private shadowRest = 1;
  private trailClock = 0;
  private trailHead = 0;
  private readonly glow: number[];
  private readonly sparkGoal = new Vector3();
  private sparkFollow = 0;
  private readonly stars = { open: false, amount: 0, since: 0 };
  private readonly scratch = { ray: new Ray(), sphere: new Sphere(), a: new Vector3(), b: new Vector3(), c: new Vector3() };
  private readonly lens: Lens = { focus: 8, aperture: 1, exposure: 1, bloom: 0.1, vignette: 0.5, fade: 1 };

  constructor(private readonly canvas: HTMLCanvasElement, config: ExperienceConfig, private readonly events: ExperienceEvents, private readonly calm: boolean) {
    registerChunks();
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x000000, 1);

    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.quality = detectQuality(info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '');
    const { quality, uniforms } = this;
    const defines = { TRAIL: TRAIL_LENGTH, SHADOW_TAPS: quality.shadowTaps };
    uniforms.uAccent.value.set(config.accentColor);

    const spec = { ...config.bouquet, roses: MathUtils.clamp(Math.round(config.bouquet.roses), 9, 21) };
    this.flowers = arrangeBouquet(spec, new Random(spec.seed));
    this.garden = new RoseGarden(this.flowers, quality, uniforms, defines, spec.seed);
    this.bouquet = new Bouquet(this.flowers, spec, quality, uniforms, defines);
    this.glow = this.flowers.map(() => 0);
    const hero = this.flowers[0] as FlowerSpec;
    this.heroCenter = hero.position.clone().addScaledVector(hero.facing, 0.48);

    this.pipeline = new Pipeline(this.renderer, quality);
    this.shadows = new ShadowPass(quality.shadowSize, uniforms);
    this.petals = new FallingPetals(quality.fallingPetals, uniforms, defines);
    this.water = new Water(quality.reflection, uniforms, this.haze, this.petals.ripples);
    const message = config.constellation.trim() || config.recipientName.trim() || 'You';
    this.field = new ParticleField(this.garden, this.bouquet, quality, uniforms, this.pipeline.points, defines, message, spec.seed);
    this.field.uniforms.uField.value.copy(this.heroCenter);
    this.dust = new Dust(quality.dust, uniforms, this.pipeline.points);
    this.sea = new Sea(quality.sea, uniforms, this.pipeline.points);
    this.spark = new Spark(uniforms, this.pipeline.points);

    this.solids.add(new Backdrop(this.haze).mesh, ...this.garden.meshes, ...this.bouquet.pieces.map((p) => p.mesh), this.petals.mesh, this.water.mesh);
    this.shadows.add(...this.garden.depthMeshes, ...this.bouquet.pieces.map((p) => p.depth));
    this.lights.add(this.sea.points, this.field.points, this.dust.points, this.spark.points);

    this.film = calm ? directStills(config, this.heroCenter) : directFilm(config, this.heroCenter);

    this.pointer = new PointerInput(canvas, { onTap: this.tap, onHold: () => this.toggleStars(true) });
    this.adaptive = new AdaptiveQuality(quality, {
      setPixelRatio: () => this.resize(),
      restShadows: () => (this.shadowRest = 2),
      dropReflection: () => this.water.disableReflection(),
      dropDepthOfField: () => {
        this.pipeline.disableDepthOfField();
        this.lights.traverse((object) => {
          const material = (object as Points).material as Material | undefined;
          if (material) material.depthTest = true;
        });
      },
      thinParticles: (share) => this.field.points.geometry.setDrawRange(0, Math.floor(quality.particles * share)),
    });

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(canvas);
    canvas.addEventListener('webglcontextlost', this.lost);
    document.addEventListener('visibilitychange', this.visibility);
    this.resize();
    this.film.seek(0);
  }

  /** Compiles every program without blocking the page, then draws the first frame. */
  async prepare(): Promise<void> {
    this.bouquet.pieces.forEach((piece) => (piece.mesh.visible = piece.depth.visible = true));
    await Promise.all([
      this.renderer.compileAsync(this.solids, this.rig.camera),
      this.renderer.compileAsync(this.lights, this.rig.camera),
      this.renderer.compileAsync(this.shadows.scene, this.rig.camera),
    ]);
    this.prepared = true;
    this.start();
  }

  get pulse(): Pulse {
    const s = this.film.state;
    const flying = (x: number): number => 4 * x * (1 - x);
    return { time: this.time, phase: this.phase, flight: Math.max(flying(s.heroGather), flying(s.gather) * 0.8, flying(s.ribbonR) * 0.4, flying(s.sea) * 0.7, flying(this.stars.amount)), stars: this.stars.amount };
  }

  get duration(): number {
    return this.film.duration;
  }

  begin(): void {
    this.time = 0;
    this.beatIndex = 0;
    this.setPhase('film');
  }

  replay(): void {
    this.toggleStars(false);
    this.stars.amount = 0;
    gsap.killTweensOf(this.garden.states);
    this.garden.states.forEach((state) => (state.bloom = 0));
    Object.assign(this.orbit, { azimuth: 0, elevation: 0, velocityX: 0, velocityY: 0, zoom: 1 });
    this.begin();
  }

  /** Jumps to the finished bouquet, just before the words. */
  skip(): void {
    this.time = Math.max(this.time, this.film.duration * (this.calm ? 0.55 : 0.8));
    this.beatIndex = this.film.beats.findIndex((beat) => beat.at > this.time);
    if (this.beatIndex < 0) this.beatIndex = this.film.beats.length;
  }

  /** For reviewing frames: puts the film at `seconds` and leaves it there until resumed. */
  freezeAt(seconds: number, clock = seconds): void {
    this.stop();
    this.setPhase(seconds >= this.film.duration ? 'final' : 'film');
    this.time = seconds;
    this.clock = clock;
    this.step(0);
    this.step(0);
  }

  /** Turns the finished bouquet by degrees. Used by the keyboard. */
  nudge(azimuth: number, elevation: number): void {
    if (this.phase !== 'final') return;
    this.orbit.azimuth += azimuth;
    this.orbit.elevation = MathUtils.clamp(this.orbit.elevation + elevation, -7, 48);
  }

  /** Every rose answers at once: the first one, then outward through the bouquet. */
  flourish(): void {
    if (this.phase !== 'final' || this.calm) return;
    this.flowers.forEach((flower, i) => this.stir(i, i === 0 ? 0 : 0.15 + flower.order * 1.1, true));
    this.events.onTouch?.(0, true);
  }

  toggleStars(open = !this.stars.open): void {
    if (open === this.stars.open || (open && this.phase !== 'final')) return;
    this.stars.open = open;
    this.stars.since = this.clock;
    if (open) this.placeStars();
    this.events.onStars(open);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.previous = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  dispose(): void {
    this.stop();
    this.resizer.disconnect();
    this.pointer.dispose();
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    document.removeEventListener('visibilitychange', this.visibility);
    this.film.dispose();
    gsap.killTweensOf(this.garden.states);
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    for (const scene of [this.solids, this.lights, this.shadows.scene]) {
      scene.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.geometry) geometries.add(mesh.geometry);
        if (mesh.material) materials.add(mesh.material as Material);
      });
      scene.clear();
    }
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    this.garden.dispose();
    this.bouquet.dispose();
    this.water.dispose();
    this.shadows.dispose();
    this.pipeline.dispose();
    this.renderer.dispose();
  }

  // ---------------------------------------------------------------- frame

  private readonly loop = (now: number): void => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.loop);
    const elapsed = now - this.previous;
    this.previous = now;
    this.adaptive.sample(elapsed);
    // A stall must not skip the story: long frames slow the film instead of cutting it.
    this.step(Math.min(elapsed / 1000, 1 / 15));
  };

  private step(delta: number): void {
    this.clock += delta;
    if (this.phase === 'film') {
      this.time += delta;
      this.fireBeats();
      if (this.time >= this.film.duration) this.setPhase('final');
    }
    this.film.seek(this.phase === 'entry' ? 0 : this.time);
    this.updateCue();

    const s = this.film.state;
    const u = this.uniforms;
    u.uTime.value = this.clock * (this.calm ? 0.35 : 1);
    u.uWind.value = s.wind;

    this.updateInfluence(delta);
    this.rig.apply(s, this.influence, this.aspect);
    this.updatePointer(delta);
    this.updateFlowers(delta);
    this.updateLight();
    this.updateSpark(delta);
    this.updateParticles();
    this.petals.update(this.clock, s.petals);
    this.petals.touchWater(this.ring.x, this.ring.z, this.clock - this.ring.at);
    this.sea.touchWater(this.ring.x, this.ring.z, this.clock - this.ring.at);
    this.water.amount.value = s.water;
    this.sea.update(s.sea);
    u.uDew.value = s.dew;

    const every = this.quality.secondaryEvery;
    const turn = this.turn++;
    if (turn % (every * this.shadowRest) === 0) this.shadows.render(this.renderer, this.scratch.a.lerpVectors(this.heroCenter, BOUQUET_CENTER, s.scope), MathUtils.lerp(1.4, 4.5, s.scope));
    if (turn % every === every - 1) this.water.reflect(this.renderer, this.solids, this.rig.camera);

    const { lens } = this;
    lens.focus = Math.max(0.6, this.rig.distance - s.focusNear);
    lens.aperture = s.aperture * this.rig.distance * 1.15;
    lens.exposure = s.exposure;
    lens.bloom = s.bloom + this.influence.sky * 0.03;
    lens.vignette = s.vignette;
    lens.fade = s.fade;
    this.pipeline.render(this.solids, this.lights, this.rig.camera, lens);
  }

  private fireBeats(): void {
    const { beats } = this.film;
    while (this.beatIndex < beats.length && (beats[this.beatIndex] as { at: number }).at <= this.time) {
      this.events.onBeat?.((beats[this.beatIndex] as { beat: Beat }).beat);
      this.beatIndex++;
    }
  }

  private updateCue(): void {
    const next = this.phase === 'entry' ? null : this.film.cues.find((cue) => this.time >= cue.from && this.time < cue.to) ?? null;
    if (next === this.cue) return;
    this.cue = next;
    this.events.onCue(next);
  }

  private updateInfluence(delta: number): void {
    const { orbit, influence, pointer } = this;
    const now = performance.now();
    pointer.update(delta, now);
    const free = this.phase === 'final';

    pointer.takeDrag(this.drag);
    const zoom = pointer.takeZoom();
    if (free && delta > 0) {
      const width = this.canvas.clientWidth || 1;
      const reach = 150 / Math.min(width, 900);
      if (this.drag.lengthSq() > 0) {
        orbit.velocityX = (-this.drag.x * reach) / delta;
        orbit.velocityY = (this.drag.y * reach * 0.6) / delta;
      }
      orbit.azimuth += orbit.velocityX * delta;
      orbit.elevation = MathUtils.clamp(orbit.elevation + orbit.velocityY * delta, -7, 48);
      const friction = Math.exp(-delta * 3.4);
      orbit.velocityX *= friction;
      orbit.velocityY *= friction;
      orbit.zoom = MathUtils.clamp(orbit.zoom * (1 + zoom), 0.45, 1.25);
    }
    const ease = 1 - Math.exp(-delta * 5);
    // Left alone, the picture breathes: a few degrees of drift, slower than anyone notices.
    const idle = free && !this.calm ? Math.sin((this.time + this.clock) * 0.09) * 2.2 : 0;
    influence.azimuth += (orbit.azimuth + idle - influence.azimuth) * ease;
    influence.elevation += (orbit.elevation - influence.elevation) * ease;
    influence.zoom += (orbit.zoom - influence.zoom) * ease;

    const lean = this.calm || !pointer.present ? 0 : 1;
    const slow = 1 - Math.exp(-delta * 1.8);
    influence.parallaxX += (pointer.ndc.x * -lean - influence.parallaxX) * slow;
    influence.parallaxY += (pointer.ndc.y * -lean - influence.parallaxY) * slow;

    if (this.stars.open && this.clock - this.stars.since > STARS_HOLD_SECONDS) this.toggleStars(false);
    const goal = this.stars.open ? 1 : 0;
    const speed = delta / (this.stars.open ? 4.2 : 3.2);
    this.stars.amount = MathUtils.clamp(this.stars.amount + Math.sign(goal - this.stars.amount) * Math.min(speed, Math.abs(goal - this.stars.amount)), 0, 1);
    influence.sky = smooth(this.stars.amount);
  }

  /** Finds what the pointer is touching in the world and leaves a fading wake there. */
  private updatePointer(delta: number): void {
    const { pointer, scratch, rig } = this;
    const trail = this.uniforms.uTrail.value;
    const decay = Math.exp(-delta * 2.3);
    for (const point of trail) point.w *= decay;
    this.uniforms.uTrailRadius.value = MathUtils.lerp(0.5, 0.85, this.film.state.scope);

    this.hovered = -1;
    if (!pointer.present) return;

    this.pick();
    if (this.hovered < 0) {
      // Not on a flower: the plane through the subject, facing the lens.
      rig.camera.getWorldDirection(scratch.b);
      const along = scratch.a.dot(scratch.b);
      const depth = scratch.c.subVectors(rig.target, rig.camera.position).dot(scratch.b) - 0.6;
      this.touchPoint.copy(rig.camera.position).addScaledVector(scratch.a, depth / Math.max(along, 0.1));
    }

    const strength = MathUtils.clamp(pointer.speed / 900, 0, 1) * (this.calm ? 0.2 : 0.75);
    this.trailClock += delta;
    if (this.trailClock > 0.045) {
      this.trailClock = 0;
      this.trailHead = (this.trailHead + 1) % TRAIL_LENGTH;
    }
    const head = trail[this.trailHead] as Vector4;
    head.set(this.touchPoint.x, this.touchPoint.y, this.touchPoint.z, Math.max(head.w, strength));
  }

  /** Casts from the lens through the pointer. Leaves the ray's direction in scratch.a and the flower, if any, in `hovered`. */
  private pick(): void {
    const { pointer, scratch, rig } = this;
    scratch.a.set(pointer.ndc.x, pointer.ndc.y, 0.5).unproject(rig.camera).sub(rig.camera.position).normalize();
    scratch.ray.set(rig.camera.position, scratch.a);
    this.hovered = -1;
    let nearest = Infinity;
    this.garden.states.forEach((state, i) => {
      if (state.solid < 0.4) return;
      const flower = this.flowers[i] as FlowerSpec;
      scratch.sphere.set(scratch.b.copy(flower.position).addScaledVector(flower.facing, 0.42 * flower.scale), 0.78 * flower.scale);
      const hit = scratch.ray.intersectSphere(scratch.sphere, scratch.c);
      if (!hit) return;
      const distance = hit.distanceToSquared(rig.camera.position);
      if (distance < nearest) {
        nearest = distance;
        this.hovered = i;
        this.touchPoint.copy(hit);
      }
    });
  }

  private updateFlowers(delta: number): void {
    const s = this.film.state;
    const ease = 1 - Math.exp(-delta * 3.5);
    this.garden.states.forEach((state, i) => {
      const flower = this.flowers[i] as FlowerSpec;
      if (i === 0) {
        state.gather = s.heroGather;
        state.solid = s.heroSolid;
        state.open = s.heroOpen * flower.open;
      } else {
        state.gather = ramp(s.gather, flower.order, 0.75);
        state.solid = ramp(s.solid, flower.order, 0.6);
        state.open = smooth(ramp(s.open, flower.order, 0.8)) * flower.open;
      }
      const wanted = i === this.hovered ? 1 : 0;
      this.glow[i] = (this.glow[i] as number) + (wanted - (this.glow[i] as number)) * ease;
      state.glow = (this.glow[i] as number) * 0.8 + this.influence.sky * 0.5 + this.pointer.holding * 0.7;
    });
    this.garden.meshes.forEach((mesh, i) => (mesh.visible = (this.garden.depthMeshes[i] as Mesh).visible = (i === 0 ? s.heroSolid : s.solid) > 0));
    this.garden.update();
    this.bouquet.setReveal('stems', s.stemsR);
    this.bouquet.setReveal('leaves', s.leavesR);
    this.bouquet.setReveal('blossoms', s.blossomsR);
    this.bouquet.setReveal('tissue', s.paperR);
    this.bouquet.setReveal('paper', s.paperR);
    this.bouquet.setReveal('ribbon', s.ribbonR);
    this.bouquet.setReveal('tag', s.tag);
    this.uniforms.uCrowd.value = s.solid;
  }

  private updateLight(): void {
    const s = this.film.state;
    const u = this.uniforms;
    const night = 1 - this.influence.sky * 0.45; // the room dims while the stars speak
    const view = MathUtils.degToRad(s.azimuth);

    // Lights are placed relative to the lens, like a crew walking with the camera: key high on the left
    // and slightly behind, rim low on the right and well behind.
    const key = view - 1.35 + s.keyAngle;
    u.uKeyDir.value.set(Math.sin(key) * 0.82, 0.74, Math.cos(key) * 0.82).normalize();
    const back = view + Math.PI - 0.75;
    u.uBackDir.value.set(Math.sin(back), 0.34, Math.cos(back)).normalize();
    u.uKeyColor.value.copy(WARM).multiplyScalar(2.7 * s.key * night);
    u.uBackColor.value.copy(ROSE).multiplyScalar(1.5 * s.back * (0.5 + 0.5 * night));
    const fill = view + 1.05;
    u.uFillDir.value.set(Math.sin(fill), 0.3, Math.cos(fill)).normalize();
    u.uFillColor.value.copy(WARM).lerp(ROSE, 0.35).multiplyScalar(0.72 * s.ambient * night);
    u.uSkyColor.value.copy(SKY).multiplyScalar(0.42 * s.ambient);
    u.uGroundColor.value.copy(EARTH).multiplyScalar(0.5 * s.ambient);
    u.uFinale.value = s.finale * (1 + this.influence.sky * 0.35);

    this.haze.uHazeCenter.value.set(s.targetX, s.targetY + 0.5, s.targetZ);
    this.haze.uHazeColor.value.copy(HAZE).multiplyScalar(1.9 * s.haze * night);
    this.haze.uHazeWidth.value = s.hazeWidth;
    this.haze.uDawn.value = s.sea * (1 - this.influence.sky * 0.3);
    this.haze.uHazeTime.value = this.clock;
    this.water.glow.value.copy(ROSE).multiplyScalar(0.012 * s.key);
  }

  private updateSpark(delta: number): void {
    const s = this.film.state;
    const { scratch, spark } = this;
    const hero = this.flowers[0] as FlowerSpec;

    const path = scratch.a.set(Math.cos(s.sparkAngle) * s.sparkRadius, s.sparkHeight + 0.12 * Math.sin(s.sparkAngle * 1.7) * s.sparkRadius, Math.sin(s.sparkAngle) * s.sparkRadius).add(this.heroCenter);
    if (s.sparkToRibbon > 0) {
      const head = scratch.b.copy(this.bouquet.ribbonHead(s.ribbonR));
      head.x *= 1.06;
      head.z = head.z * 1.06 + 0.05;
      path.lerp(head, s.sparkToRibbon);
    }
    if (s.sparkToHeart > 0) {
      const heart = scratch.b.copy(hero.position).addScaledVector(hero.facing, 0.98);
      heart.x += Math.sin(this.clock * 0.7) * 0.05;
      heart.y += Math.sin(this.clock * 1.1) * 0.04;
      path.lerp(heart, s.sparkToHeart);
    }

    // After the film the light belongs to the viewer. Left alone for a while, it goes home.
    const invited = this.phase === 'final' && this.pointer.present && performance.now() - this.pointer.lastActive < 5000 && !this.stars.open;
    this.sparkFollow += ((invited ? 1 : 0) - this.sparkFollow) * (1 - Math.exp(-delta * 1.4));
    if (this.sparkFollow > 0.001) {
      const lift = scratch.c.subVectors(this.rig.camera.position, this.touchPoint).normalize().multiplyScalar(0.55);
      lift.y += 0.18;
      this.sparkGoal.lerp(lift.add(this.touchPoint), delta > 0 ? 1 - Math.exp(-delta * 3.2) : 1);
      path.lerp(this.sparkGoal, smooth(this.sparkFollow));
    } else this.sparkGoal.copy(path);

    spark.moveTo(path, delta || 0.016);
    const shine = s.spark * (1 - this.influence.sky * 0.6);
    spark.brightness.value = shine;
    this.uniforms.uSparkPos.value.copy(path);
    const power = shine * MathUtils.lerp(0.42, 1.1, s.scope) * (0.75 + 0.5 * this.sparkFollow);
    this.uniforms.uSparkColor.value.set(1.0 * power, 0.7 * power, 0.55 * power, MathUtils.lerp(4.5, 1.8, s.scope));
  }

  private updateParticles(): void {
    const s = this.film.state;
    const { uniforms } = this.field;
    uniforms.uAwake.value = s.awake;
    uniforms.uCalm.value = s.calm;
    uniforms.uStars.value = this.stars.amount;
    this.field.setPart('stems', s.stemsG, s.stemsR);
    this.field.setPart('leaves', s.leavesG, s.leavesR);
    this.field.setPart('blossoms', s.blossomsG, s.blossomsR);
    this.field.setPart('tissue', s.paperG, s.paperR);
    this.field.setPart('paper', s.paperG, s.paperR);
    this.field.setPart('ribbon', s.ribbonG, s.ribbonR);
    this.dust.amount.value = s.dust;
  }

  // ---------------------------------------------------------------- moments

  /** Fixes the constellation in the sky facing the viewer, sized to the space above the bouquet. */
  private placeStars(): void {
    const { uStarOrigin, uStarRight, uStarUp } = this.field.uniforms;
    const camera = this.rig.camera;
    const forward = camera.getWorldDirection(new Vector3());
    const right = new Vector3().crossVectors(forward, camera.up).normalize();
    const up = new Vector3().crossVectors(right, forward).normalize();
    const letters = this.field.starLetters;
    const width = Math.min(this.rig.visibleWidth * (this.aspect < 1 ? 0.8 : 0.72), 2.2 + letters * 1.2, STARS_MAX_HEIGHT / this.field.starHeight);
    uStarOrigin.value.set(0, 7.0 + width * this.field.starHeight * 0.5, 0).addScaledVector(forward, 0.4);
    uStarRight.value.copy(right).multiplyScalar(width);
    uStarUp.value.copy(up).multiplyScalar(width);
  }

  private readonly tap = (): void => {
    if (this.stars.open) return this.toggleStars(false);
    this.pick(); // a quick touch can end before the next frame would have looked
    const i = this.hovered;
    if (i < 0) return this.touchWater();
    if ((this.garden.states[i]?.solid ?? 0) < 1) return;
    this.events.onTouch?.(i, this.stir(i));
  };

  /** A bud opens or closes. An open rose draws in and opens again. Returns whether it ends open. */
  private stir(i: number, delay = 0, alwaysOpen = false): boolean {
    const state = this.garden.states[i];
    const flower = this.flowers[i];
    if (!state || !flower) return false;
    gsap.killTweensOf(state, 'bloom');
    const onStart = (): void => void (this.glow[i] = 1.6);
    const bud = flower.open < 0.6;
    const opening = alwaysOpen || !bud || state.bloom < 0.2;
    if (bud) gsap.to(state, { bloom: opening ? 1.02 - flower.open : 0, duration: 2.6, delay, ease: 'power2.out', onStart });
    else gsap.timeline({ delay }).to(state, { bloom: -0.34, duration: 0.7, ease: 'sine.inOut', onStart }).to(state, { bloom: 0, duration: 2.4, ease: 'power2.out' });
    return opening;
  }

  /** A touch that reaches the water sends a ring through it, and through the lights resting on it. */
  private touchWater(): void {
    const { ray } = this.scratch;
    const reach = (WATER_Y - ray.origin.y) / Math.min(ray.direction.y, -1e-4);
    if (this.phase !== 'final' || ray.direction.y > -0.01 || reach > 90) return;
    Object.assign(this.ring, { x: ray.origin.x + ray.direction.x * reach, z: ray.origin.z + ray.direction.z * reach, at: this.clock });
    this.events.onWater?.();
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.events.onPhase(phase);
  }

  private resize(): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.aspect = width / height;
    this.renderer.setPixelRatio(this.adaptive?.ratio ?? 1);
    this.renderer.setSize(width, height, false);
    this.renderer.getDrawingBufferSize(this.size);
    this.pipeline.setSize(this.size.x, this.size.y);
    this.water.setSize(this.size.x, this.size.y);
  }

  private readonly visibility = (): void => {
    if (document.hidden) this.stop();
    else if (this.prepared) this.start();
  };

  private readonly lost = (event: Event): void => {
    event.preventDefault();
    this.stop();
    this.events.onLost();
  };
}
