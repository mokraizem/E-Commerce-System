import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Product } from "@/lib/market";
import pictureAt from "@/lib/picture";
import { layOut, STALL } from "@/lib/stalls";

// The market stall from the approved design. Its measurements are centimetres.
const WIDTH = 120;
const STRIPES = 10;
const STRIPE = (WIDTH + 14) / STRIPES;
const CLOTH = 56;
const FOOT = 5;
const SIGN = { width: 74, height: 17, y: 46 };

const at = <T extends BufferGeometry>(
  geometry: T,
  x: number,
  y: number,
  z: number,
) => geometry.translate(x, y, z);

/** One geometry for everything with the same paint, so a stall takes few drawing steps. */
function merge(parts: BufferGeometry[]) {
  const plain = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(plain);
  for (const part of [...parts, ...plain]) part.dispose();
  return merged;
}

const evenly = <T>(count: number, make: (i: number) => T) =>
  Array.from({ length: count }, (_, i) => make(i));

/** The awning is a cloth that hangs a little between its poles. */
function stripe(i: number) {
  const geometry = new PlaneGeometry(STRIPE, CLOTH, 1, 12);
  const { position } = geometry.attributes;
  for (let k = 0; k < position.count; k++) {
    const along = 0.5 - position.getY(k) / CLOTH;
    position.setY(k, 200 - along * 30 + Math.sin(along * Math.PI) * 3);
    position.setZ(k, -22 + along * CLOTH);
  }
  geometry.computeVertexNormals();
  return at(geometry, stripeX(i), 0, 0);
}

const stripeX = (i: number) => -(WIDTH + 14) / 2 + STRIPE * (i + 0.5);

/** The rounded flap at the end of a stripe. It hangs from the awning's edge, which is its zero. */
function flap(i: number) {
  const shape = new Shape();
  shape.moveTo(-STRIPE / 2, 0);
  shape.lineTo(STRIPE / 2, 0);
  shape.lineTo(STRIPE / 2, -7);
  shape.absarc(0, -7, STRIPE / 2, 0, Math.PI, true);
  return at(new ShapeGeometry(shape, 16), stripeX(i), 0, 0);
}

const isPainted = (i: number) => i % 2 === 0;

function build() {
  const all = evenly(STRIPES, (i) => i);
  const painted = all.filter(isPainted);
  const white = all.filter((i) => !isPainted(i));
  const poles = [-WIDTH / 2 + 3, WIDTH / 2 - 3].flatMap((x) =>
    [-19, 19].map((z) => {
      const length = z > 0 ? 94 : 112;
      return at(new BoxGeometry(3.6, length, 3.6), x, 74 + length / 2, z);
    }),
  );
  return {
    wood: merge([
      at(new RoundedBoxGeometry(WIDTH, 5, 46, 4, 0.8), 0, 72, 0),
      ...poles,
    ]),
    // It stands on the foot. If the two shared a side, that side would flicker.
    base: at(new BoxGeometry(WIDTH - 6, 70 - FOOT, 38), 0, (70 + FOOT) / 2, 0),
    grooves: merge(
      evenly(9, (i) =>
        at(
          new BoxGeometry(0.7, 68 - FOOT, 0.6),
          -WIDTH / 2 + 3 + ((WIDTH - 6) * (i + 1)) / 10,
          (68 + FOOT) / 2,
          19.2,
        ),
      ),
    ),
    foot: at(new BoxGeometry(WIDTH - 6, FOOT, 38), 0, FOOT / 2, 0),
    back: at(new BoxGeometry(WIDTH - 6, 100, 1), 0, 124, -20),
    board: at(
      new RoundedBoxGeometry(SIGN.width, SIGN.height, 2.4, 4, 0.8),
      0,
      SIGN.y,
      20.5,
    ),
    text: at(new PlaneGeometry(SIGN.width, SIGN.height), 0, SIGN.y, 21.8),
    paintedCloth: merge(painted.map(stripe)),
    whiteCloth: merge(white.map(stripe)),
    paintedFlaps: merge(painted.map(flap)),
    whiteFlaps: merge(white.map(flap)),
  };
}

/** Between the counter and the awning, just in front of the front poles. */
const SHUTTER = { width: 112, height: 104, z: 21.2 };
const SLAT = 5;

/** The grey slats, drawn once and repeated. */
function createSlats() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 32;
  const pen = canvas.getContext("2d");
  if (pen) {
    pen.fillStyle = "#93a0a6";
    pen.fillRect(0, 0, 4, 32);
    pen.fillStyle = "#c3ccd0";
    pen.fillRect(0, 0, 4, 5);
    pen.fillStyle = "#6f7d83";
    pen.fillRect(0, 28, 4, 4);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const DEEPER = 1.2;
const TEXT_WIDTH = 1024;

/** The name on the sign, in the same size and font as on the still picture. */
function createSign(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = TEXT_WIDTH;
  canvas.height = Math.round((TEXT_WIDTH * SIGN.height) / SIGN.width);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const write = (words: string) => {
    const pen = canvas.getContext("2d");
    if (!pen) return;
    const size =
      (Math.min(7, 82 / Math.max(1, words.length)) / 100) *
      STALL.width *
      (TEXT_WIDTH / SIGN.width);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = "#15181a";
    pen.font = `700 ${size}px ${getComputedStyle(document.body).fontFamily}`;
    pen.letterSpacing = `${size * -0.02}px`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(words, canvas.width / 2, canvas.height * 0.52);
    texture.needsUpdate = true;
  };
  write(name);
  return { texture, write };
}

/** Builds stalls that share their shapes. Call `dispose` when the scene goes. */
export function createWorkshop(onLoad: () => void) {
  const shapes = build();
  const flat = (color: number | string, roughness: number) =>
    new MeshStandardMaterial({ color, roughness, side: DoubleSide });
  const shared = {
    wood: flat(0xd9b382, 0.7),
    white: flat(0xf6f6f4, 0.7),
    foot: flat(0x24272a, 0.8),
    grooves: new MeshStandardMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.22,
    }),
  };
  const waste: { dispose: () => void }[] = [
    ...Object.values(shapes),
    ...Object.values(shared),
  ];
  const loader = new TextureLoader();

  function stand(product: Product, x: number, width: number, height: number) {
    const item = new Group();
    const texture = loader.load(
      pictureAt({ src: product.image, width: 400 }),
      (loaded) => {
        if (!product.size) {
          // A photo is cut to a square, like everywhere else.
          const { width: w, height: h } = loaded.image as HTMLImageElement;
          const side = Math.min(w, h);
          loaded.repeat.set(side / w, side / h);
          loaded.offset.set((1 - side / w) / 2, (1 - side / h) / 2);
        }
        onLoad();
      },
    );
    texture.colorSpace = SRGBColorSpace;
    const print = new MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      ...(product.size && {
        transparent: true,
        alphaTest: 0.4,
        side: DoubleSide,
      }),
    });
    const edge = product.size ? 0 : 1.4;
    const face = new Mesh(
      new PlaneGeometry(width - edge * 2, height - edge * 2),
      print,
    );
    face.position.y = height / 2;
    item.add(face);
    waste.push(texture, print, face.geometry);
    if (product.size) {
      face.castShadow = true;
    } else {
      const card = new Mesh(new BoxGeometry(width, height, 0.8), shared.white);
      card.position.set(0, height / 2, -0.5);
      card.castShadow = true;
      item.add(card);
      item.rotation.x = -0.06;
      waste.push(card.geometry);
    }
    item.position.set(x, STALL.counter, 6);
    return item;
  }

  return {
    /** `color` is the awning's. */
    build(color: string, name: string, products: Product[] = []) {
      const paint = flat(color, 0.55);
      const wall = flat(color, 0.9);
      const sign = createSign(name);
      const text = new MeshBasicMaterial({
        map: sign.texture,
        transparent: true,
        toneMapped: false,
      });
      waste.push(paint, wall, sign.texture, text);

      const stall = new Group();
      const put = (shape: BufferGeometry, material: Material, to = stall) => {
        const mesh = new Mesh(shape, material);
        mesh.castShadow = mesh.receiveShadow = true;
        to.add(mesh);
        return mesh;
      };
      put(shapes.wood, shared.wood);
      put(shapes.base, paint);
      put(shapes.grooves, shared.grooves).castShadow = false;
      put(shapes.foot, shared.foot);
      put(shapes.back, wall);
      put(shapes.board, shared.white);
      put(shapes.text, text).castShadow = false;
      put(shapes.paintedCloth, paint);
      put(shapes.whiteCloth, shared.white);
      const flaps = new Group();
      flaps.position.set(0, 170, 34.05);
      put(shapes.paintedFlaps, paint, flaps);
      put(shapes.whiteFlaps, shared.white, flaps);
      stall.add(flaps);

      const goods = layOut(products).map(({ product, x, width, height }) =>
        stand(product, x, width, height),
      );
      if (goods.length) stall.add(...goods);

      const setPaint = (next: Color) => {
        // Daylight washes the paint out, so it is mixed a little deeper than the colour people see.
        paint.color.setRGB(
          next.r ** DEEPER,
          next.g ** DEEPER,
          next.b ** DEEPER,
        );
        wall.color.copy(next).lerp(new Color(0xffffff), 0.72);
      };
      setPaint(new Color(color));

      let shutter: { mesh: Mesh; slats: CanvasTexture } | undefined;
      const makeShutter = () => {
        const slats = createSlats();
        const steel = new MeshStandardMaterial({ map: slats, roughness: 0.6 });
        const { width, height, z } = SHUTTER;
        // Its top is its zero, so it can grow downwards.
        const sheet = at(new PlaneGeometry(width, height), 0, -height / 2, 0);
        const mesh = put(sheet, steel);
        mesh.position.set(0, STALL.counter + height, z);
        waste.push(slats, steel, sheet);
        return { mesh, slats };
      };
      /** 0 is open and 1 is closed. */
      const shut = (down: number) => {
        if (!down && !shutter) return;
        shutter ??= makeShutter();
        const { mesh, slats } = shutter;
        mesh.visible = down > 0.01;
        mesh.scale.y = Math.max(0.01, down);
        // More slats instead of taller ones, so it rolls and doesn't stretch.
        slats.repeat.y = (down * SHUTTER.height) / SLAT;
      };
      return { group: stall, flaps, goods, setPaint, write: sign.write, shut };
    },
    dispose() {
      for (const thing of waste) thing.dispose();
    },
  };
}

export type StallModel = ReturnType<ReturnType<typeof createWorkshop>["build"]>;
