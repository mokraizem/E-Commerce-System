import gsap from "gsap";
import {
  type AnimationAction,
  AnimationMixer,
  Box3,
  type Color,
  DirectionalLight,
  Group,
  LoopOnce,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Sphere,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const FIELD = 22; // degrees
/** The angle that shows a product best, slightly from the side and from above. */
export const REST = { turn: -0.5, tilt: 0.14 };

/** The names that a 3D file uses for the part that takes the finish, and for the way it comes apart. */
const FINISH = "finish";
const APART = "apart";

/** The 3D file itself can't be read. Any other failure is the device's. */
export class UnreadableFile extends Error {}

/** Shows one product on a clear canvas. It only draws when something changed and someone can see it. */
export async function createProductView(
  canvas: HTMLCanvasElement,
  address: string,
  signal: AbortSignal,
) {
  const loader = new GLTFLoader();
  // A 3D file may not make visitors load anything from another site.
  loader.manager.setURLModifier((url) =>
    url === address || /^(blob|data):/.test(url) ? url : "data:,",
  );
  const file = await loader.loadAsync(address).catch((cause) => {
    throw new UnreadableFile("The 3D file can't be read", { cause });
  });
  const model = file.scene;

  const finish: MeshStandardMaterial[] = [];
  const meshes: Mesh[] = [];
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    meshes.push(part);
    part.castShadow = part.receiveShadow = true;
    const { material } = part;
    if (material instanceof MeshStandardMaterial && material.name === FINISH)
      finish.push(material);
  });
  const waste = () => {
    for (const { geometry, material } of meshes) {
      geometry.dispose();
      for (const one of [material].flat()) {
        for (const value of Object.values(one))
          if (value?.isTexture) value.dispose();
        one.dispose();
      }
    }
  };
  if (signal.aborted) {
    waste();
    return;
  }

  const mixer = new AnimationMixer(model);
  const clip = file.animations.find((a) => a.name === APART);
  let taking: AnimationAction | undefined;
  if (clip) {
    taking = mixer.clipAction(clip).setLoop(LoopOnce, 1);
    taking.clampWhenFinished = true;
    taking.play();
  }
  const setPose = (apart: number) => {
    if (!taking || !clip) return;
    taking.paused = false;
    taking.time = apart * clip.duration;
    mixer.update(0);
  };
  const measure = (apart: number) => {
    setPose(apart);
    model.updateMatrixWorld(true);
    return new Box3().setFromObject(model).getBoundingSphere(new Sphere());
  };
  const apartSize = measure(1);
  const wholeSize = measure(0);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const surroundings = new PMREMGenerator(renderer);
  const environment = surroundings.fromScene(new RoomEnvironment(), 0.04);
  surroundings.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.75;

  // Everything is scaled to a whole product with a radius of 1, whatever it measures.
  const scale = 1 / wholeSize.radius;
  const spin = new Group();
  model.position.copy(wholeSize.center).multiplyScalar(-scale);
  model.scale.multiplyScalar(scale);
  spin.add(model);
  scene.add(spin);
  const furthest = Math.max(
    1,
    apartSize.radius * scale,
    apartSize.center.distanceTo(wholeSize.center) * scale +
      apartSize.radius * scale,
  );

  const sun = new DirectionalLight(0xffffff, 2.3);
  sun.position.set(-1.6, 3, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.01;
  Object.assign(sun.shadow.camera, {
    left: -furthest,
    right: furthest,
    top: furthest,
    bottom: -furthest,
    near: 0.1,
    far: 4 + furthest * 2,
  });
  scene.add(sun);

  const camera = new PerspectiveCamera(FIELD, 1, 0.1, 100);
  /** Change these and call `draw`. Angles are in radians, `apart` goes from 0 to 1. `x` and `y` move it, in radiuses of the product. */
  const pose = { ...REST, x: 0, y: 0, zoom: 1, apart: 0 };
  let dirty = true;
  let seen = false;
  const watcher = new IntersectionObserver(([entry]) => {
    seen = !!entry?.isIntersecting;
  });
  watcher.observe(canvas);

  function render() {
    setPose(pose.apart);
    spin.rotation.set(pose.tilt, pose.turn, 0, "XYZ");
    const radius = 1 + (furthest - 1) * pose.apart;
    // The narrower side of the canvas decides how far away the camera stands.
    const half = (FIELD * Math.PI) / 360;
    const side = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));
    camera.position.set(-pose.x, -pose.y, radius / Math.sin(side) / pose.zoom);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function draw() {
    if (!dirty || !seen) return;
    dirty = false;
    render();
  }
  gsap.ticker.add(draw);

  return {
    pose,
    comesApart: !!clip,
    /** How far something moves when a finger moves by one pixel. */
    perPixel: () =>
      (2 * camera.position.z * Math.tan((FIELD * Math.PI) / 360)) /
      (canvas.clientHeight || 1),
    draw: () => {
      dirty = true;
    },
    /** A still picture of its best side. */
    picture() {
      const now = { ...pose };
      Object.assign(pose, REST, { x: 0, y: 0, zoom: 1, apart: 0 });
      render();
      const picture = canvas.toDataURL("image/webp", 0.8);
      Object.assign(pose, now);
      dirty = true;
      return picture;
    },
    setColor(color: Color) {
      for (const material of finish) material.color.copy(color);
      dirty = true;
    },
    resize(width: number, height: number) {
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      dirty = true;
    },
    dispose() {
      gsap.ticker.remove(draw);
      watcher.disconnect();
      mixer.stopAllAction();
      waste();
      environment.dispose();
      sun.dispose();
      renderer.dispose();
    },
  };
}

export type ProductView = NonNullable<
  Awaited<ReturnType<typeof createProductView>>
>;
