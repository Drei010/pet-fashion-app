import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  type Matrix4,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Triangle,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PhotoItem } from '../items';

export type Point = [number, number, number];
export const { sin, cos, PI } = Math;
export const tau = PI * 2;
export const ivory = 0xfff0cf,
  gold = 0xffb431,
  ink = 0x343149,
  rose = 0xef4263,
  jade = 0x138d83,
  blue = 0x327ace,
  lilac = 0x9972e2,
  chocolate = 0x803f31;

// All coordinates are relative to the attachment bone. Three.js handles
// topology, transformations and batching. Only the fabric profiles are bespoke.
export class MeshBuilder {
  private parts: BufferGeometry[] = [];
  transform?: Matrix4;
  readonly palette: number[];
  constructor(readonly item?: PhotoItem) {
    this.palette = item?.colors.map((hex) => parseInt(hex, 16)) ?? [];
  }

  private add(color: number, geometry: BufferGeometry) {
    if (this.transform) geometry.applyMatrix4(this.transform);
    const tint = new Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.deleteAttribute('uv');
    this.parts.push(geometry);
  }

  // Wrap a segmented plane around discrete garment or frame cross-sections.
  surface(color: number, rows: number, sides: number, point: (row: number, a: number) => Point) {
    const grid = new PlaneGeometry(1, 1, sides, rows - 1);
    const positions = grid.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const j = Math.floor(i / (sides + 1)),
        a = (tau * (i % (sides + 1))) / sides;
      positions.setXYZ(i, ...point(j, a));
    }
    grid.computeVertexNormals();
    this.add(color, grid);
  }

  ring(color: number, profile: [number, number][], depth = 1, z = 0, x = 0, sides = 24) {
    const path = profile.map(([y, r]) => new Vector2(r, y));
    this.add(color, new LatheGeometry(path, sides).scale(1, 1, depth).translate(x, 0, z));
  }

  // A fan on the underlying surface keeps printed dots flat and inexpensive.
  dot(color: number, point: (u: number, v: number) => Point) {
    this.surface(color, 2, 8, (row, angle) => point(row * sin(angle), row * cos(angle)));
  }

  ball(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    tilt = 0,
    sides = 10,
  ) {
    this.add(
      color,
      new SphereGeometry(1, sides, 6).scale(w, h, d).rotateZ(tilt).translate(x, y, z),
    );
  }

  bar(color: number, from: Point, to: Point, r: number, end = r, sides = 8) {
    const a = new Vector3(...from),
      b = new Vector3(...to);
    const rotation = new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    this.add(
      color,
      new CylinderGeometry(end, r, a.distanceTo(b), sides)
        .applyQuaternion(rotation)
        .translate(...a.lerp(b, 0.5).toArray()),
    );
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    this.add(color, new BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z));
  }

  star(color: number, x: number, y: number, z: number, r: number, points = 5) {
    this.surface(color, 4, points * 2, (j, a) => {
      const radius = (j === 0 || j === 3 ? 0 : r) * (0.76 + 0.24 * cos(points * a));
      return [x + radius * sin(a), y + radius * cos(a), z + [-0.024, -0.018, 0.018, 0.045][j]];
    });
  }

  flower(color: number, x: number, y: number, z: number, r: number, petals = 6, center?: number) {
    for (let k = 0; k < petals; k++) {
      const a = (tau * k) / petals;
      this.ball(
        color,
        x + 0.61 * r * sin(a),
        y + 0.61 * r * cos(a),
        z,
        r * 0.31,
        r * 0.49,
        r * 0.27,
        -a,
        6,
      );
    }
    this.ball(
      center ?? gold,
      x,
      y,
      z + r * 0.19,
      r * 0.41,
      r * 0.41,
      r * 0.31,
      0,
      center === undefined ? 10 : 6,
    );
  }

  bow(color: number, x: number, y: number, z: number, r: number, knot = gold) {
    for (const s of [-1, 1]) {
      this.surface(color, 5, 10, (j, a) => {
        const t = [0, 0.19, 0.76, 0.99, 1][j],
          width = [0, 0.19, 0.51, 0.42, 0][j];
        return [
          x + s * t * r,
          y + r * (width * sin(a) + 0.12 * t),
          z + r * (width * 0.6 * cos(a) - 0.2 * t * t),
        ];
      });
    }
    this.ball(knot, x, y, z + 0.04, r * 0.27, r * 0.29, r * 0.26);
  }

  finish() {
    const mesh = mergeGeometries(this.parts);
    // A lathed cap or tapered pleat can collapse one half of a quad at its tip.
    const triangle = new Triangle();
    const index = mesh.index!.array,
      faces: number[] = [];
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2];
      triangle.setFromAttributeAndIndices(mesh.attributes.position, a, b, c);
      if (triangle.getArea() > 1e-9) faces.push(a, b, c);
    }
    return mesh.setIndex(faces);
  }
}
