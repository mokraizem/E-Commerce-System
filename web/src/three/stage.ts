import gsap from "gsap";
import {
  Camera,
  DirectionalLight,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const EYE_HEIGHT = 123.5;
const NEAR = 60;

/** The part of the scene that the canvas shows, measured at the middle of the stalls. */
export type View = {
  /** Pixels for one unit of the scene. */
  scale: number;
  /** What is in the middle and at the lower edge. */
  x: number;
  bottom: number;
};

/**
 * A canvas that only draws when something changed and someone can see it.
 * Whatever the eye does, the middle of a stall stays where the page puts it, so the scene lines up with the links over it.
 */
export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const surroundings = new PMREMGenerator(renderer);
  const environment = surroundings.fromScene(new RoomEnvironment(), 0.04);
  surroundings.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.75;

  const sun = new DirectionalLight(0xffffff, 2.3);
  sun.castShadow = true;
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.4;
  scene.add(sun, sun.target);

  const camera = new Camera();
  camera.matrixAutoUpdate = true;

  /** Where the eye is, away from the middle of the view. */
  const eye = { x: 0, y: 0 };
  const view: View = { scale: 1, x: 0, bottom: 0 };
  let dirty = true;
  let seen = false;
  let width = 0;
  let height = 0;

  const watcher = new IntersectionObserver(([entry]) => {
    seen = !!entry?.isIntersecting;
  });
  watcher.observe(canvas);

  function draw() {
    if (!dirty || !seen || !width || !height) return;
    dirty = false;
    const w = width / view.scale;
    const h = height / view.scale;
    // Further away on a wide screen, so the stalls at the ends don't stretch.
    const distance = Math.max(520, w * 1.3);
    camera.position.set(view.x + eye.x, EYE_HEIGHT + eye.y, distance);
    const near = NEAR / distance;
    const low = (view.bottom - camera.position.y) * near;
    camera.projectionMatrix.makePerspective(
      (-w / 2 - eye.x) * near,
      (w / 2 - eye.x) * near,
      low + h * near,
      low,
      NEAR,
      distance + 400,
      camera.coordinateSystem,
      camera.reversedDepth,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene, camera);
  }
  gsap.ticker.add(draw);

  return {
    scene,
    eye,
    /** Draws once more. `moved` also draws the shadows again. */
    invalidate(moved = false) {
      dirty = true;
      if (moved) renderer.shadowMap.needsUpdate = true;
    },
    setView(next: Partial<View>) {
      Object.assign(view, next);
      dirty = true;
    },
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(width, height, false);
      dirty = true;
    },
    /** Lights the stalls between two places on the street. */
    light(from: number, to: number) {
      const middle = (from + to) / 2;
      const half = (to - from) / 2 + 90;
      sun.target.position.set(middle, 100, 0);
      sun.position.set(middle - 105, 295, 165);
      Object.assign(sun.shadow.camera, {
        left: -half,
        right: half,
        top: 170,
        bottom: -170,
        near: 1,
        far: 700 + half,
      });
      sun.shadow.camera.updateProjectionMatrix();
      const pixels = Math.min(4096, renderer.capabilities.maxTextureSize);
      sun.shadow.mapSize.set(half > 200 ? pixels : 1024, 1024);
      renderer.shadowMap.needsUpdate = true;
      dirty = true;
    },
    dispose() {
      gsap.ticker.remove(draw);
      watcher.disconnect();
      environment.dispose();
      sun.dispose();
      renderer.dispose();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
