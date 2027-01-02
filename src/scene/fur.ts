import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  type Material,
  RepeatWrapping,
  Vector2,
  Vector3,
} from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import type { Breed } from '../breeds/catalog';

// A small, mipmapped grain field fills the gaps between individual fibers.
// Sample it in the bind pose so the detail moves with the skin, even on
// legs and ears where all vertices share a single palette coordinate.
export function coatGrain() {
  const data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < data.length; i++) data[i] = MathUtils.seededRandom(i) * 256;
  const texture = new DataTexture(data, 128, 128);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function shadeCoat(material: Material, grain: DataTexture) {
  material.vertexColors = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grainMap = { value: grain };
    const varyings =
      'varying vec3 groomPoint; varying vec3 groomNormal; varying float groomAmount;\n';
    shader.vertexShader =
      varyings +
      'attribute float fiber;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       groomPoint = position;
       groomNormal = normal;
       groomAmount = fiber;`,
      );
    shader.fragmentShader =
      varyings +
      'uniform sampler2D grainMap;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        // Soften the two painted atlas panels. Leave swatches untouched.
        if (vMapUv.y > 0.25 && groomAmount > 0.0) {
          vec2 stepUV = vec2(0.68 / 256.0, 0.68 / 128.0);
          vec2 drift = (texture2D(grainMap, vMapUv * 3.0).rg - 0.5) * stepUV;
          vec2 coord = vMapUv + drift;
          vec2 flipUV = vec2(-stepUV.x, stepUV.y);
          vec3 feather = texture2D(map, coord + stepUV).rgb + texture2D(map, coord - stepUV).rgb
                       + texture2D(map, coord + flipUV).rgb + texture2D(map, coord - flipUV).rgb;
          diffuseColor.rgb = 0.32 * diffuseColor.rgb + 0.17 * feather * diffuse;
        }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 p = groomPoint + 0.009 * sin(22.0 * groomPoint.yzx);
       vec3 weight = groomNormal * groomNormal;
       weight /= max(dot(weight, vec3(1.0)), 0.001);
       float fuzz = dot(weight, vec3(
         texture2D(grainMap, vec2(p.z - p.y * 0.6, p.y) * vec2(1.3, 0.28)).r,
         texture2D(grainMap, p.xz * vec2(1.3, 0.24)).g,
         texture2D(grainMap, vec2(p.x + p.y * p.x, p.y) * vec2(1.3, 0.28)).b));
       float rim = pow(1.0 - clamp(normal.z, 0.0, 1.0), 3.0);
       outgoingLight *= 1.0 + groomAmount * (fuzz - 0.5) * 0.64;
       outgoingLight += groomAmount * rim * (0.08 + 0.26 * fuzz) * sqrt(diffuseColor.rgb);
       #include <opaque_fragment>`,
        );
  };
}

// Short tapered fibers share the coat's draw, UVs and skeleton. Only the
// displayed pet needs this detail. Keep the loader cache and photo index bare.
export function groom(source: BufferGeometry, bones: string[], breed?: Breed) {
  const { position, normal, uv, skinIndex, skinWeight } = source.attributes;
  const base = position.count;
  const count = breed?.pattern === 'wrinkle' ? 0 : 28000;
  const total = base + count * 3;
  const src = source.index!;
  const index = new Uint32Array(src.count + count * 3);
  index.set(src.array);
  const result = new BufferGeometry();
  result.setIndex(new BufferAttribute(index, 1));
  for (const key of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const attr = source.getAttribute(key);
    const data =
      key === 'skinIndex' ? new Uint16Array(total * 4) : new Float32Array(total * attr.itemSize);
    data.set(attr.array);
    result.setAttribute(key, new BufferAttribute(data, attr.itemSize));
  }
  const rgb = new BufferAttribute(new Float32Array(total * 3).fill(1), 3);
  result.setAttribute('color', rgb);
  const fiber = new BufferAttribute(new Uint8Array(total), 1);
  result.setAttribute('fiber', fiber);

  // Let the sampler interpolate a joint, paw influence and length in its
  // color channel. The only two-bone patches span a shin and its own paw.
  const parent = bones.map((name, i) =>
    name.endsWith('Paw') ? bones.indexOf(name.slice(0, -3)) : i,
  );
  const paw = bones.map((name) => bones.indexOf(name + 'Paw'));
  const density = new BufferAttribute(new Float32Array(base), 1);
  const guide = new BufferAttribute(new Float32Array(base * 3), 3);
  const head = bones.indexOf('Head'),
    body = bones.indexOf('Body'),
    tail = bones.indexOf('Tail');
  for (let i = 0; i < base; i++) {
    const v = uv.getY(i);
    const tile = v > 0.25 ? -1 : Math.floor(uv.getX(i) * 16) + 16 * (Math.floor((1 - v) * 8) - 6);
    if (tile === 25 || (tile === 6 && breed?.species !== 'Cat')) {
      // A darker limbal ring and a lit lower iris around the modeled pupil.
      const ray = Math.atan2(normal.getY(i), normal.getX(i));
      const gain =
        0.27 +
        0.92 * Math.max(0, normal.getZ(i)) -
        0.58 * normal.getY(i) +
        0.09 * Math.sin(ray * 37);
      const light = Math.max(0.04, gain);
      rgb.setXYZ(i, light, light, light);
    }
    if (![-1, 0, 2, 11, 12, 28, 29, 30].includes(tile)) continue;
    if (count) fiber.setX(i, 1);
    const joint = parent[skinIndex.getX(i)];
    const foot = paw[joint];
    const influence =
      foot === -1
        ? 0
        : skinIndex.getX(i) === foot
          ? skinWeight.getX(i)
          : skinIndex.getY(i) === foot
            ? skinWeight.getY(i)
            : 0;
    const length =
      joint === head
        ? tile === -1
          ? 0.68
          : 0.44
        : joint === tail
          ? 1.35
          : joint === body
            ? 1
            : 0.72;
    guide.setXYZ(i, joint, influence, length);
    density.setX(i, joint === head ? 1.55 : 1);
  }

  if (count) {
    const surface = new BufferGeometry();
    surface.setIndex(src);
    surface
      .setAttribute('position', position)
      .setAttribute('normal', normal)
      .setAttribute('uv', uv);
    surface.setAttribute('density', density).setAttribute('color', guide);
    let seed = 1;
    const random = () => MathUtils.seededRandom(seed++);
    // The installed r180 sampler exposes this method before its type declarations do.
    const sampler = new MeshSurfaceSampler(new Mesh(surface, [])) as MeshSurfaceSampler & {
      setRandomGenerator(fn: () => number): MeshSurfaceSampler;
    };
    sampler.setRandomGenerator(random).setWeightAttribute('density').build();
    const point = new Vector3(),
      n = new Vector3(),
      flow = new Vector3(),
      cross = new Vector3();
    const data = new Color(),
      st = new Vector2();
    const attrs = result.attributes;
    const long = ['ruff', 'mane', 'topknot', 'curls', 'feather', 'beard'].includes(
      breed?.fur ?? '',
    );
    const span = long ? 0.073 : breed?.fur === 'sleek' ? 0.033 : 0.051;
    for (let hair = 0; hair < count; hair++) {
      sampler.sample(point, n, data, st);
      const joint = Math.round(data.r);
      const size = span * data.b * (0.6 + 0.7 * random());
      // Brush away from the face, down the flanks and back along the tail.
      flow.set((random() - 0.5) * 0.5, -0.55 + random() * 0.35, -1);
      if (joint === head) flow.y = n.y > 0.15 ? 0.55 : -0.75;
      else if (joint === tail) flow.y = 0.95;
      else if (joint !== body) flow.y = -2;
      flow.projectOnPlane(n).normalize();
      cross.crossVectors(flow, n).normalize();
      flow.addScaledVector(n, 0.38 + random() * 0.56).normalize();
      n.addScaledVector(cross, (random() - 0.5) * 0.6).normalize();
      const shade = 0.79 + 0.42 * random();
      const start = base + 3 * hair;
      for (let k = 0; k < 3; k++) {
        const id = start + k;
        index[src.count + 3 * hair + k] = id;
        const side = k === 2 ? 0 : (k === 0 ? -1 : 1) * size * 0.072;
        const along = k === 2 ? size : -0.002;
        attrs.position.setXYZ(
          id,
          point.x + side * cross.x + along * flow.x,
          Math.max(0, point.y + side * cross.y + along * flow.y),
          point.z + side * cross.z + along * flow.z,
        );
        attrs.normal.setXYZ(id, n.x, n.y, n.z);
        attrs.uv.setXY(id, st.x, st.y);
        attrs.skinIndex.setXYZW(id, joint, Math.max(0, paw[joint]), 0, 0);
        attrs.skinWeight.setXYZW(id, 1 - data.g, data.g, 0, 0);
        const light = shade * (k === 2 ? 1.5 : 0.86);
        rgb.setXYZ(id, light, light, light);
      }
    }
  }
  result.computeBoundingSphere();
  return result;
}
