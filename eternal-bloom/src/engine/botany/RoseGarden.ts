import {
  BufferAttribute,
  DataTexture,
  DoubleSide,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NearestFilter,
  RGBAFormat,
  ShaderMaterial,
} from 'three';
import type { QualitySettings } from '../../config/quality';
import { Random } from '../random';
import depthFrag from '../shaders/rose.depth.frag.glsl?raw';
import depthVert from '../shaders/rose.depth.vert.glsl?raw';
import frag from '../shaders/rose.frag.glsl?raw';
import vert from '../shaders/rose.vert.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import type { FlowerSpec } from './layout';
import { PETAL_TEXELS, SEPALS, toneColors, writeRose } from './rose';

const FLOWER_TEXELS = 6;

/** What the director and the pointer may change about one flower, every frame. */
export interface FlowerState {
  /** Opening the story asks for. */
  open: number;
  /** Particles arriving on the surface, 0 to 1. */
  gather: number;
  /** Skin formed over the particles, 0 to 1. */
  solid: number;
  /** Light held inside, from hover. */
  glow: number;
  /** Extra opening from touch. */
  bloom: number;
}

export interface PetalAddress {
  row: number;
  flower: number;
  layer: number;
  kind: number;
}

/**
 * All roses in the film. Petals are rows in a texture; two instanced draws (first rose in high detail,
 * the rest lighter) evaluate them on the GPU, so an entire bouquet opening costs one small texture upload.
 */
export class RoseGarden {
  readonly flowers: FlowerSpec[];
  readonly states: FlowerState[];
  readonly petals: PetalAddress[] = [];
  readonly meshes: Mesh[] = [];
  readonly depthMeshes: Mesh[] = [];

  private readonly petalTexture: DataTexture;
  private readonly flowerTexture: DataTexture;
  private readonly flowerData: Float32Array;

  constructor(flowers: FlowerSpec[], quality: QualitySettings, uniforms: SharedUniforms, defines: Record<string, number>, seed: number) {
    this.flowers = flowers;
    this.states = flowers.map(() => ({ open: 0, gather: 0, solid: 0, glow: 0, bloom: 0 }));

    const perRose = quality.petalsPerRose;
    const heroPetals = perRose + 8;
    const rows = heroPetals + SEPALS + (flowers.length - 1) * (perRose + SEPALS);
    const petalData = new Float32Array(rows * PETAL_TEXELS * 4);
    this.flowerData = new Float32Array(flowers.length * FLOWER_TEXELS * 4);

    const rng = new Random(seed * 7 + 11);
    let row = 0;
    let heroRows = 0;
    flowers.forEach((flower, index) => {
      const count = index === 0 ? heroPetals : perRose;
      const start = row;
      row = writeRose(petalData, row, index, count, rng);
      if (index === 0) heroRows = row;
      for (let r = start; r < row; r++) {
        const o = r * PETAL_TEXELS * 4;
        this.petals.push({ row: r, flower: index, layer: petalData[o + 1] as number, kind: petalData[o + 14] as number });
      }
      this.writeFlower(index, flower, rng);
    });

    this.petalTexture = table(petalData, PETAL_TEXELS, rows);
    this.flowerTexture = table(this.flowerData, FLOWER_TEXELS, flowers.length);
    uniforms.uPetalTex.value = this.petalTexture;
    uniforms.uFlowerTex.value = this.flowerTexture;

    const material = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, defines: quality.tier === 'low' ? defines : { ...defines, DEW: 1 }, side: DoubleSide });
    const depthMaterial = new ShaderMaterial({ vertexShader: depthVert, fragmentShader: depthFrag, uniforms, defines, side: DoubleSide });

    const hero = petalGrid(quality.heroGrid, 0, heroRows);
    const others = petalGrid(quality.petalGrid, heroRows, rows - heroRows);
    for (const geometry of [hero, others]) {
      const mesh = new Mesh(geometry, material);
      const depth = new Mesh(geometry, depthMaterial);
      // Positions come from the shader, so bounding volumes would lie.
      mesh.frustumCulled = depth.frustumCulled = false;
      this.meshes.push(mesh);
      this.depthMeshes.push(depth);
    }
  }

  /** Uploads per-flower state. A few hundred bytes. */
  update(): void {
    this.states.forEach((state, i) => {
      const o = i * FLOWER_TEXELS * 4 + 8;
      this.flowerData[o] = state.open + state.bloom;
      this.flowerData[o + 1] = state.gather;
      this.flowerData[o + 2] = state.solid;
      this.flowerData[o + 3] = state.glow;
    });
    this.flowerTexture.needsUpdate = true;
  }

  dispose(): void {
    this.petalTexture.dispose();
    this.flowerTexture.dispose();
  }

  private writeFlower(index: number, flower: FlowerSpec, rng: Random): void {
    const o = index * FLOWER_TEXELS * 4;
    const d = this.flowerData;
    const colors = toneColors(flower.tone, rng);
    d.set([flower.position.x, flower.position.y, flower.position.z, flower.scale], o);
    d.set([flower.quaternion.x, flower.quaternion.y, flower.quaternion.z, flower.quaternion.w], o + 4);
    d.set([colors.deep.r, colors.deep.g, colors.deep.b, 0], o + 12);
    d.set([colors.mid.r, colors.mid.g, colors.mid.b, flower.seed], o + 16);
    d.set([colors.edge.r, colors.edge.g, colors.edge.b, colors.translucency], o + 20);
  }
}

function table(data: Float32Array, width: number, height: number): DataTexture {
  const texture = new DataTexture(data, width, height, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** A (u, v) grid instanced once per petal. v is denser towards the tip, where the curl lives. */
function petalGrid([across, along]: [number, number], firstPetal: number, count: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  const positions = new Float32Array((across + 1) * (along + 1) * 3);
  let p = 0;
  for (let j = 0; j <= along; j++) {
    const g = j / along;
    const v = g * 0.3 + Math.sin((g * Math.PI) / 2) * 0.7;
    for (let i = 0; i <= across; i++) {
      positions[p++] = (i / across) * 2 - 1;
      positions[p++] = v;
      positions[p++] = 0;
    }
  }
  const indices: number[] = [];
  const stride = across + 1;
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      const a = j * stride + i;
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.setAttribute('aPetal', new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => firstPetal + i), 1));
  geometry.instanceCount = count;
  return geometry;
}
