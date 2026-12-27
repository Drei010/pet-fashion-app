import { anchorShape, shapedGeometry } from './shape';
import { breedById } from '../breeds/catalog';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { Platform } from 'react-native';
import {
  AnimationMixer,
  Euler,
  LinearFilter,
  SRGBColorSpace,
  DataTexture,
  LoopOnce,
  MathUtils,
  SkinnedMesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { Canvas, loader, model, useFrame, useLoader } from './fiber';
import { baseFit, fitKey, template, type Pet, type Template } from '../pets';
import { width, height } from '../coat';
import { storage } from '../storage';
import { anchors, catalog, categories } from '../wardrobe';

export const initialView = { yaw: 0.58, elevation: 0.18, zoom: 1 };
export const isSoftwareRenderer = (gpu: string) =>
  Platform.OS !== 'web' && /software renderer|swiftshader|llvmpipe/i.test(gpu);
export type Clip = 'Idle' | 'Walk' | 'Sit' | 'Play';
type Props = {
  view: typeof initialView;
  mode: Clip;
  pet: Pet;
  active: boolean;
  onPlayed: () => void;
  onReady: (gpu: string) => void;
  onFrame: (calls: number, triangles: number) => void;
};

function shadowMap() {
  const pixels = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < 16384; i++) {
    const x = ((i % 128) - 63.5) / 64;
    const z = (Math.floor(i / 128) - 63.5) / 64;
    const radius = Math.hypot(x, z);
    const paw = Math.hypot((Math.abs(x) * 1.42 - 0.395) / 0.36, (Math.abs(z * 2.1) - 0.67) / 0.42);
    const alpha = 0.5 * Math.max(0, 1 - radius ** 2) ** 2 + 0.55 * Math.max(0, 1 - paw ** 2) ** 2;
    pixels.set([255, 255, 255, Math.round(255 * alpha)], i * 4);
  }
  const map = new DataTexture(pixels, 128, 128);
  map.needsUpdate = true;
  return map;
}

function Model({ view, mode, pet, onPlayed, onReady, onFrame }: Props) {
  const { outfit, base, accent, pattern, design } = pet;
  const breed = breedById(pet.breed);
  const covered = breed?.fur === 'topknot' && !!outfit.Hats;
  const { scene, animations: clips } = useLoader(loader, model(template(pet)));
  // Blender samples even unkeyed bones. Leave fit transforms under user control.
  const animations = useMemo(
    () =>
      clips.map((source) => {
        const clip = source.clone();
        clip.tracks = clip.tracks.filter((track) => !track.name.startsWith('anchor_'));
        return clip;
      }),
    [clips],
  );
  const mixer = useMemo(() => new AnimationMixer(scene), [scene]);
  const shade = useMemo(shadowMap, []);
  const current = useRef({ ...initialView });
  const renderer = useRef('');
  const coat = scene.getObjectByName('Coat') as SkinnedMesh | undefined;
  if (!coat || !(coat.material as MeshStandardMaterial).map) {
    throw new Error('Incomplete bundled model');
  }

  useLayoutEffect(() => {
    if (!design) return;
    const original = coat.geometry;
    const adjusted = shapedGeometry(
      original,
      coat.morphTargetDictionary!,
      design.form,
      breed && {
        breed,
        shape: pet.shape,
        covered,
        bones: coat.skeleton.bones.map((b) => b.name),
      },
    );
    coat.geometry = adjusted;
    return () => {
      coat.geometry = original;
      adjusted.dispose();
    };
  }, [coat, design?.form, breed, pet.shape, covered]);
  useLayoutEffect(() => {
    const original = coat.material as MeshStandardMaterial;
    // The other meshes share the atlas, so only replace the coat material.
    const material = original.clone();
    const texture = new DataTexture(
      storage.texture({ base, accent, pattern, design, breed: pet.breed }),
      width,
      height,
    );
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearFilter;
    texture.needsUpdate = true;
    material.map = texture;
    coat.material = material;
    return () => {
      coat.material = original;
      material.dispose();
      texture.dispose();
    };
  }, [coat, base, accent, pattern, design?.paint, pet.breed]);

  // Apply the selection before the first frame of the bundled scene.
  useLayoutEffect(() => {
    for (const category of categories) {
      const anchor = scene.getObjectByName(anchors[category])!;
      const origin = (anchor.userData.origin ??= anchor.position.clone());
      const fit = pet.fits[fitKey(pet, category)] ?? baseFit;
      const rest = anchorShape(category, design?.form, breed, pet.shape);
      anchor.position.set(
        origin.x + fit.x / 100,
        origin.y + rest.up + fit.y / 100,
        origin.z + rest.forward + fit.z / 100,
      );
      anchor.quaternion.setFromEuler(
        new Euler(
          MathUtils.degToRad(fit.rx),
          MathUtils.degToRad(fit.ry),
          MathUtils.degToRad(fit.rz),
        ),
      );
      anchor.scale.set(rest.x, rest.y, rest.z).multiplyScalar(fit.scale / 100);
      for (const id of catalog[category]) {
        const piece = scene.getObjectByName(id);
        if (!piece) throw new Error(`Missing accessory: ${id}`);
        piece.visible = outfit[category] === id;
      }
    }
  }, [scene, outfit, pet]);
  useEffect(() => {
    const action = mixer.clipAction(animations.find((clip) => clip.name === mode)!);
    if (mode === 'Play') {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    action.reset().fadeIn(0.13).play();
    mixer.addEventListener('finished', onPlayed);
    return () => {
      mixer.removeEventListener('finished', onPlayed);
      action.fadeOut(0.13);
    };
  }, [mode, mixer, animations, onPlayed]);

  useEffect(
    () => () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      shade.dispose();
    },
    [mixer, scene, shade],
  );

  useFrame(({ camera, gl, size }, elapsed) => {
    // A software renderer can fall far behind the JS frame loop. Wait for
    // the last batch to drain so Expo GL can present it before drawing more.
    if (isSoftwareRenderer(renderer.current)) {
      (gl.getContext() as ExpoWebGLRenderingContext).flushEXP();
    }
    const dt = Math.min(0.08, elapsed);
    mixer.update(dt);
    const pose = current.current;
    pose.yaw = MathUtils.damp(pose.yaw, view.yaw, 16, dt);
    pose.elevation = MathUtils.damp(pose.elevation, view.elevation, 16, dt);
    pose.zoom = MathUtils.damp(pose.zoom, view.zoom, 16, dt);
    const distance = 10 * Math.cos(pose.elevation);
    const extra =
      { Compact: 0, Standard: 0.17, Tall: 0.38 }[pet.shape] + (pet.species === 'Cat' ? 0.06 : 0);
    const center = 1.37 + extra / 2;
    camera.position.set(
      distance * Math.sin(pose.yaw),
      center + 10 * Math.sin(pose.elevation),
      distance * Math.cos(pose.yaw),
    );
    camera.lookAt(0, center, 0);
    // Leave room for the nose and wagging tail when Mochi turns sideways.
    const span = breed
      ? 4.1 + (1.4 + Math.max(0, breed.length - 1) * 2) * Math.sin(pose.yaw) ** 4
      : 3.65 + 0.65 * Math.sin(pose.yaw) ** 4;
    camera.zoom = Math.min(size.width / span, size.height / (3.94 + extra)) * pose.zoom;
    camera.updateProjectionMatrix();
    const { calls, triangles } = gl.info.render;
    if (triangles > 0) {
      if (!renderer.current) {
        const context = gl.getContext();
        renderer.current = context.getParameter(context.RENDERER) || 'Unknown GPU';
        onReady(renderer.current);
      }
      onFrame(calls, triangles);
    }
  });
  return (
    <>
      <hemisphereLight args={['#fffaf0', '#ffeada', 2.14]} />
      <directionalLight position={[-4, 6, 4]} intensity={1.72} color="#fff6e6" />
      <directionalLight position={[2, 4, -4]} intensity={1.8} color="#fff4d9" />
      <primitive object={scene} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -0.25]}>
        <planeGeometry args={[2.84, 4.2]} />
        <meshBasicMaterial
          transparent
          map={shade}
          opacity={0.78}
          color="#476333"
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

export function clearModel(key: Template) {
  useLoader.clear(loader, model(key));
}

export function Viewer(props: Props) {
  return (
    <Canvas
      orthographic
      flat
      gl={{ alpha: true, antialias: Platform.OS === 'web' }}
      camera={{ position: new Vector3(5, 3, 8), near: 0.1, far: 45 }}
      frameloop={props.active ? 'always' : 'never'}
    >
      <Suspense fallback={null}>
        <Model {...props} />
      </Suspense>
    </Canvas>
  );
}
