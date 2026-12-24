import { Suspense, useEffect, useMemo, useRef } from 'react';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { Platform } from 'react-native';
import {
  AnimationMixer,
  DataTexture,
  LoopOnce,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { Canvas, loader, model, useFrame, useLoader } from './fiber';

export const initialView = { yaw: 0.58, elevation: 0.18, zoom: 1 };
export const isSoftwareRenderer = (gpu: string) =>
  Platform.OS !== 'web' && /software renderer|swiftshader|llvmpipe/i.test(gpu);
export type Clip = 'Idle' | 'Walk' | 'Play';
type Props = {
  view: typeof initialView;
  mode: Clip;
  hat: boolean;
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

function Mochi({ view, mode, hat, onPlayed, onReady, onFrame }: Props) {
  const { scene, animations } = useLoader(loader, model);
  const mixer = useMemo(() => new AnimationMixer(scene), [scene]);
  const shade = useMemo(shadowMap, []);
  const current = useRef({ ...initialView });
  const renderer = useRef('');
  const accessory = scene.getObjectByName('Hat');
  const coat = scene.getObjectByName('Coat') as Mesh | undefined;
  if (!accessory || !coat || !(coat.material as MeshStandardMaterial).map) {
    throw new Error('Incomplete bundled model');
  }

  useEffect(() => {
    accessory.visible = hat;
  }, [accessory, hat]);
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
    camera.position.set(
      distance * Math.sin(pose.yaw),
      1.37 + 10 * Math.sin(pose.elevation),
      distance * Math.cos(pose.yaw),
    );
    camera.lookAt(0, 1.37, 0);
    camera.zoom = Math.min(size.width / 3.65, size.height / 3.94) * pose.zoom;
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

export function clearModel() {
  useLoader.clear(loader, model);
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
        <Mochi {...props} />
      </Suspense>
    </Canvas>
  );
}
