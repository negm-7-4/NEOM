import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  AdditiveBlending,
  type PerspectiveCamera,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { QualitySettings } from '../../config/quality';
import bloomDown from '../shaders/bloom.down.frag.glsl?raw';
import bloomUp from '../shaders/bloom.up.frag.glsl?raw';
import dofFrag from '../shaders/dof.frag.glsl?raw';
import dofMix from '../shaders/dof.mix.frag.glsl?raw';
import quadVert from '../shaders/fullscreen.vert.glsl?raw';
import gradeFrag from '../shaders/grade.frag.glsl?raw';

/** Look controls the director animates. */
export interface Lens {
  focus: number;
  aperture: number;
  exposure: number;
  bloom: number;
  vignette: number;
  /** 1 is the full image, 0 is black. */
  fade: number;
}

/** Shared by every point material: solid depth to test against, and the lens for per-particle bokeh. */
export interface PointUniforms {
  uSolidDepth: IUniform<Texture | null>;
  uManualDepth: IUniform<number>;
  uLens: IUniform<Vector4>;
  uCocPixels: IUniform<number>;
  uViewport: IUniform<Vector2>;
}

const hdr = (samples = 0): WebGLRenderTarget =>
  new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: samples > 0, samples });

/**
 * HDR frame, in order: solids (MSAA) → depth of field → light particles → bloom → grade.
 *
 * Particles are drawn after depth of field on purpose. They have no depth of their own, so a
 * post-process blur would smear them by whatever is behind them. Each point opens into its own
 * bokeh disc in the vertex shader instead, and tests itself against the solid depth.
 */
export class Pipeline {
  readonly points: PointUniforms;
  private readonly renderer: WebGLRenderer;
  private dof: boolean;
  private readonly solid: WebGLRenderTarget;
  private readonly half = hdr();
  private readonly frame = hdr();
  private readonly mips: WebGLRenderTarget[];
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new Camera();
  private readonly dofMaterial: ShaderMaterial;
  private readonly mixMaterial: ShaderMaterial;
  private readonly downMaterial: ShaderMaterial;
  private readonly upMaterial: ShaderMaterial;
  private readonly gradeMaterial: ShaderMaterial;
  private seed = 0;

  constructor(renderer: WebGLRenderer, quality: QualitySettings) {
    this.renderer = renderer;
    this.dof = quality.depthOfField;
    this.solid = hdr(quality.samples);
    const depth = new DepthTexture(4, 4, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.solid.depthTexture = depth;
    this.mips = Array.from({ length: quality.bloomLevels }, () => hdr());

    this.points = {
      uSolidDepth: { value: depth },
      uManualDepth: { value: this.dof ? 1 : 0 },
      uLens: { value: new Vector4(0.05, 100, 6, 0) },
      uCocPixels: { value: 0 },
      uViewport: { value: new Vector2(1, 1) },
    };

    const pass = (fragmentShader: string, uniforms: Record<string, IUniform>, defines: Record<string, number> = {}, additive = false): ShaderMaterial =>
      new ShaderMaterial({
        vertexShader: quadVert,
        fragmentShader,
        uniforms,
        defines,
        depthTest: false,
        depthWrite: false,
        transparent: additive,
        blending: additive ? AdditiveBlending : NoBlending,
      });

    this.dofMaterial = pass(dofFrag, { uColor: { value: null }, uDepth: { value: depth }, uTexel: { value: new Vector2() }, uLens: this.points.uLens, uMaxCoc: { value: 8 } }, { DOF_TAPS: Math.max(quality.dofTaps, 1) });
    this.mixMaterial = pass(dofMix, { uSharp: { value: null }, uBlur: { value: null }, uTexel: { value: new Vector2() } });
    this.downMaterial = pass(bloomDown, { uSource: { value: null }, uTexel: { value: new Vector2() }, uThreshold: { value: 0 } });
    this.upMaterial = pass(bloomUp, { uSource: { value: null }, uTexel: { value: new Vector2() }, uWeight: { value: 1 } }, {}, true);
    this.gradeMaterial = pass(gradeFrag, {
      uColor: { value: null },
      uBloom: { value: null },
      uBloomAmount: { value: 0.1 },
      uExposure: { value: 1 },
      uVignette: { value: 0.5 },
      uFade: { value: 1 },
      uSeed: { value: 0 },
      uAspect: { value: 1 },
    });

    const triangle = new BufferGeometry();
    triangle.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    triangle.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.quad = new Mesh(triangle, this.gradeMaterial);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  /** True while points must test depth themselves. False: they share the solids' depth buffer. */
  get manualDepth(): boolean {
    return this.dof;
  }

  /** Sizes are drawing-buffer pixels. */
  setSize(width: number, height: number): void {
    this.solid.setSize(width, height);
    this.frame.setSize(this.dof ? width : 4, this.dof ? height : 4);
    this.half.setSize(this.dof ? Math.ceil(width / 2) : 4, this.dof ? Math.ceil(height / 2) : 4);
    let w = width;
    let h = height;
    for (const mip of this.mips) {
      w = Math.max(2, Math.floor(w / 2));
      h = Math.max(2, Math.floor(h / 2));
      mip.setSize(w, h);
    }
    this.points.uViewport.value.set(width, height);
    // Bokeh is a share of the picture's height, so it looks the same on a phone and a cinema display.
    this.points.uCocPixels.value = height * 0.0125;
  }

  render(solids: Scene, points: Scene, camera: PerspectiveCamera, lens: Lens): void {
    const { renderer } = this;
    this.points.uLens.value.set(camera.near, camera.far, lens.focus, lens.aperture);

    renderer.setRenderTarget(this.solid);
    renderer.clear();
    renderer.render(solids, camera);

    let image = this.solid;
    if (this.dof) {
      this.dofMaterial.uniforms.uColor!.value = this.solid.texture;
      (this.dofMaterial.uniforms.uTexel!.value as Vector2).set(1 / this.half.width, 1 / this.half.height);
      this.dofMaterial.uniforms.uMaxCoc!.value = this.half.height * 0.02;
      this.draw(this.dofMaterial, this.half);
      this.mixMaterial.uniforms.uSharp!.value = this.solid.texture;
      this.mixMaterial.uniforms.uBlur!.value = this.half.texture;
      (this.mixMaterial.uniforms.uTexel!.value as Vector2).set(1 / this.half.width, 1 / this.half.height);
      this.draw(this.mixMaterial, this.frame);
      image = this.frame;
    } else {
      renderer.setRenderTarget(this.solid);
    }
    renderer.render(points, camera);

    this.bloom(image.texture);

    const g = this.gradeMaterial.uniforms;
    g.uColor!.value = image.texture;
    g.uBloom!.value = this.mips[0]!.texture;
    g.uBloomAmount!.value = lens.bloom;
    g.uExposure!.value = lens.exposure;
    g.uVignette!.value = lens.vignette;
    g.uFade!.value = lens.fade;
    g.uSeed!.value = this.seed = (this.seed + 0.6180339) % 1;
    g.uAspect!.value = this.solid.width / this.solid.height;
    this.draw(this.gradeMaterial, null);
  }

  /** Last resort of the adaptive quality controller. */
  disableDepthOfField(): void {
    if (!this.dof) return;
    this.dof = false;
    this.points.uManualDepth.value = 0;
    this.setSize(this.solid.width, this.solid.height);
  }

  dispose(): void {
    [this.solid, this.half, this.frame, ...this.mips].forEach((target) => target.dispose());
    this.solid.depthTexture?.dispose();
    [this.dofMaterial, this.mixMaterial, this.downMaterial, this.upMaterial, this.gradeMaterial].forEach((material) => material.dispose());
    this.quad.geometry.dispose();
  }

  private bloom(source: Texture): void {
    const down = this.downMaterial.uniforms;
    let input = source;
    let w = this.solid.width;
    let h = this.solid.height;
    this.mips.forEach((mip, level) => {
      down.uSource!.value = input;
      (down.uTexel!.value as Vector2).set(1 / w, 1 / h);
      down.uThreshold!.value = level === 0 ? 0.8 : -1;
      this.draw(this.downMaterial, mip);
      input = mip.texture;
      w = mip.width;
      h = mip.height;
    });
    const up = this.upMaterial.uniforms;
    for (let i = this.mips.length - 1; i > 0; i--) {
      const small = this.mips[i]!;
      up.uSource!.value = small.texture;
      (up.uTexel!.value as Vector2).set(1 / small.width, 1 / small.height);
      up.uWeight!.value = 0.86;
      this.draw(this.upMaterial, this.mips[i - 1]!);
    }
  }

  private draw(material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
}
