import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';

export interface CraftPoint {
  position: Vector3;
  /** 0 to 1: when this point exists, relative to its material's reveal. */
  grow: number;
  /** How far it moves in the air. 0 is rigid. */
  flex?: number;
  tint?: Color;
  /** Point it unfolds from. Defaults to itself. */
  pivot?: Vector3;
  uv?: [number, number];
}

const WHITE = new Color(1, 1, 1);

/**
 * Accumulates hand-shaped surfaces (stems, leaves, paper, satin) into one geometry with the attributes
 * the craft shader needs: grow, flex, seed, tint, tangent along v, and a pivot to unfold from.
 */
export class CraftBuilder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly tangent: number[] = [];
  private readonly pivot: number[] = [];
  private readonly tint: number[] = [];
  private readonly uv: number[] = [];
  private readonly craft: number[] = [];
  private readonly index: number[] = [];

  /** Samples `fn` over u, v in [0, 1]. Normals and tangents come from the sampled surface itself. */
  addGrid(across: number, along: number, seed: number, fn: (u: number, v: number) => CraftPoint, closed = false): this {
    const base = this.position.length / 3;
    const stride = across + 1;
    const points: CraftPoint[] = [];
    for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) points.push(fn(i / across, j / along));

    const du = new Vector3();
    const dv = new Vector3();
    const n = new Vector3();
    const at = (i: number, j: number): Vector3 => (points[j * stride + i] as CraftPoint).position;
    for (let j = 0; j <= along; j++) {
      for (let i = 0; i <= across; i++) {
        const point = points[j * stride + i] as CraftPoint;
        const left = closed && i === 0 ? across - 1 : Math.max(i - 1, 0);
        const right = closed && i === across ? 1 : Math.min(i + 1, across);
        du.subVectors(at(right, j), at(left, j));
        dv.subVectors(at(i, Math.min(j + 1, along)), at(i, Math.max(j - 1, 0)));
        n.crossVectors(du, dv);
        if (n.lengthSq() < 1e-14) n.set(0, 1, 0);
        n.normalize();
        dv.normalize();
        const pivot = point.pivot ?? point.position;
        const tint = point.tint ?? WHITE;
        this.position.push(point.position.x, point.position.y, point.position.z);
        this.normal.push(n.x, n.y, n.z);
        this.tangent.push(dv.x, dv.y, dv.z);
        this.pivot.push(pivot.x, pivot.y, pivot.z);
        this.tint.push(tint.r, tint.g, tint.b);
        this.uv.push(point.uv?.[0] ?? i / across, point.uv?.[1] ?? j / along);
        this.craft.push(point.grow, point.flex ?? 0, seed);
      }
    }
    for (let j = 0; j < along; j++) {
      for (let i = 0; i < across; i++) {
        const a = base + j * stride + i;
        this.index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      }
    }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const set = (name: string, data: number[], size: number): void => {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
    };
    set('position', this.position, 3);
    set('normal', this.normal, 3);
    set('aTangent', this.tangent, 3);
    set('aPivot', this.pivot, 3);
    set('aTint', this.tint, 3);
    set('uv', this.uv, 2);
    set('aCraft', this.craft, 3);
    geometry.setIndex(this.index);
    return geometry;
  }
}
