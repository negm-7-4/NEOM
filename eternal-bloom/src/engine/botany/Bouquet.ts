import { DoubleSide, Mesh, ShaderMaterial, type BufferGeometry, type Texture, type Vector3 } from 'three';
import type { QualitySettings } from '../../config/quality';
import { Random } from '../random';
import depthFrag from '../shaders/craft.depth.frag.glsl?raw';
import frag from '../shaders/craft.frag.glsl?raw';
import vert from '../shaders/craft.vert.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { buildGypsophila, buildLeaves, buildStems } from './greenery';
import type { FlowerSpec } from './layout';
import type { BouquetSpec } from './types';
import { buildPaper, buildRibbon, buildTag, buildTissue, drawTag } from './wrapping';

export type CraftPart = 'stems' | 'leaves' | 'blossoms' | 'paper' | 'tissue' | 'ribbon' | 'tag';

interface Piece {
  part: CraftPart;
  geometry: BufferGeometry;
  mesh: Mesh;
  depth: Mesh;
  reveal: { value: number };
}

/** Everything that holds the roses together. Each part has one reveal value, 0 to 1. */
export class Bouquet {
  readonly pieces: Piece[] = [];
  readonly ribbonHead: (reveal: number) => Vector3;
  private readonly tagTexture: Texture | null = null;

  constructor(flowers: FlowerSpec[], spec: BouquetSpec, quality: QualitySettings, uniforms: SharedUniforms, defines: Record<string, number>) {
    const rng = new Random(spec.seed * 31 + 5);
    const add = (part: CraftPart, geometry: BufferGeometry, flags: Record<string, number>, extra: Record<string, { value: unknown }> = {}, reveal = { value: 0 }): void => {
      const shared = { ...uniforms, ...extra, uReveal: reveal };
      const material = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: shared, defines: { ...defines, EDGE: '0.03', ...flags }, side: DoubleSide });
      const depthMaterial = new ShaderMaterial({ vertexShader: vert, fragmentShader: depthFrag, uniforms: shared, defines: { ...defines, ...flags }, side: DoubleSide });
      const mesh = new Mesh(geometry, material);
      const depth = new Mesh(geometry, depthMaterial);
      mesh.frustumCulled = depth.frustumCulled = false;
      this.pieces.push({ part, geometry, mesh, depth, reveal });
    };

    add('stems', buildStems(flowers, rng), { STEM: 1 });
    add('leaves', buildLeaves(flowers, rng), { LEAF: 1, UNFOLD: 1 });
    add('blossoms', buildGypsophila(flowers, quality.gypsophila, rng), { BLOSSOM: 1, UNFOLD: 1 });
    add('tissue', buildTissue(rng), { TISSUE: 1, FLARE: 1 });
    add('paper', buildPaper(rng), { PAPER: 1, FLARE: 1 });
    const ribbon = buildRibbon(spec.ribbon, rng);
    this.ribbonHead = ribbon.head;
    add('ribbon', ribbon.geometry, { SATIN: 1 });

    if (spec.tag.trim()) {
      const { card, thread } = buildTag();
      this.tagTexture = drawTag(spec.tag.trim());
      const reveal = { value: 0 };
      add('tag', card, { TAG: 1, UNFOLD: 1 }, { uTagMap: { value: this.tagTexture } }, reveal);
      add('tag', thread, { STEM: 1, UNFOLD: 1 }, {}, reveal);
    }
  }

  setReveal(part: CraftPart, value: number): void {
    for (const piece of this.pieces) {
      if (piece.part !== part) continue;
      piece.reveal.value = value;
      piece.mesh.visible = piece.depth.visible = value > 0;
    }
  }

  dispose(): void {
    this.tagTexture?.dispose();
  }
}
