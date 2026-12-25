"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { Color } from "three";
import { animate } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";
import { canUse3D } from "@/three/can-use-3d";
import {
  createProductView,
  type ProductView,
  REST,
  UnreadableFile,
} from "@/three/product";

gsap.registerPlugin(ScrollTrigger);

const PER_PIXEL = 0.009; // radians
const TILT = 0.7; // the furthest up or down
const STEP = Math.PI / 6;
const FREE_TILT = Math.PI / 2; // straight from above or below
const ZOOM = { least: 0.6, most: 5 };
const FURTHEST = 1.4; // it never leaves the picture completely

export type Turn = {
  by: (steps: number) => void;
  /** Makes it this many times larger. */
  zoom: (times: number) => void;
  reset: () => void;
  /** The address of a still picture, once it is there. */
  picture: () => string | undefined;
};

type Props = {
  /** The address of the 3D file. */
  model: string;
  label: string;
  color?: string;
  /** How far it is taken apart, from 0 to 1. */
  apart?: number;
  live: boolean;
  onLive: (live: boolean) => void;
  /** It can't be drawn. `isFile` says that the file is to blame, not the device. */
  onBroken?: (isFile: boolean) => void;
  turn?: Ref<Turn>;
  /** It can also be moved, seen from above and below, and looked at from close by. This says what dragging does. */
  free?: "turn" | "move";
};

const arrows: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const within = (most: number, value: number) =>
  gsap.utils.clamp(-most, most, value);

function scaleBy({ pose }: ProductView, times: number) {
  pose.zoom = gsap.utils.clamp(ZOOM.least, ZOOM.most, pose.zoom * times);
}

function moveBy({ pose, perPixel }: ProductView, x: number, y: number) {
  pose.x = within(FURTHEST, pose.x + x * perPixel());
  pose.y = within(FURTHEST, pose.y - y * perPixel());
}

/** A product that can be turned by hand. */
export default function Product3D(props: Props) {
  const { model, label, color, apart = 0, live, onLive, turn, free } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ProductView>(undefined);
  const first = useRef({ color, apart, onBroken: props.onBroken });
  const paint = useRef<Color>(undefined);
  const grab = useRef<{ speed: number }>(undefined);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  first.current = { color, apart, onBroken: props.onBroken };

  useEffect(() => {
    const surface = canvas.current;
    const parent = surface?.parentElement;
    if (!surface || !parent || !canUse3D()) return;
    const leaving = new AbortController();
    const cleanups: (() => void)[] = [];

    async function start(surface: HTMLCanvasElement, parent: HTMLElement) {
      const made = await createProductView(surface, model, leaving.signal);
      if (!made) return;
      if (leaving.signal.aborted) return made.dispose();
      view.current = made;
      const { pose } = made;
      const { color, apart } = first.current;
      if (color) {
        paint.current = new Color(color);
        made.setColor(paint.current);
      }
      pose.apart = apart;

      const measure = () =>
        made.resize(parent.clientWidth, parent.clientHeight);
      measure();
      const sizes = new ResizeObserver(measure);
      sizes.observe(parent);

      const onLost = (event: Event) => {
        event.preventDefault();
        onLive(false);
      };
      surface.addEventListener("webglcontextlost", onLost);

      // Scrolling past turns it a little, also under a finger.
      let last = 0;
      const scroll = ScrollTrigger.create({
        trigger: parent,
        start: "top bottom",
        end: "bottom top",
        onUpdate: ({ progress }) => {
          if (!prefersReducedMotion() && !grab.current) {
            pose.turn += (progress - last) * 1.6;
            made.draw();
          }
          last = progress;
        },
      });
      last = scroll.progress;

      // It turns to its best side as it appears.
      if (!prefersReducedMotion())
        animate(pose, {
          turn: [REST.turn - 1.5, REST.turn],
          duration: 1100,
          ease: "outExpo",
          onUpdate: made.draw,
        });
      const frame = requestAnimationFrame(() => onLive(true));
      cleanups.push(() => {
        cancelAnimationFrame(frame);
        surface.removeEventListener("webglcontextlost", onLost);
        scroll.kill();
        sizes.disconnect();
        gsap.killTweensOf(pose);
        made.dispose();
      });
    }
    // Without its 3D file the product keeps its picture.
    start(surface, parent).catch((error) => {
      onLive(false);
      if (!leaving.signal.aborted)
        first.current.onBroken?.(error instanceof UnreadableFile);
    });

    return () => {
      leaving.abort();
      for (const cleanup of cleanups) cleanup();
      view.current = undefined;
      onLive(false);
    };
  }, [model, onLive]);

  // The colour flows from one finish to the next.
  useEffect(() => {
    const now = paint.current;
    if (!color || !now) return;
    const from = now.clone();
    const to = new Color(color);
    const mix = { amount: 0 };
    const painting = animate(mix, {
      amount: 1,
      duration: prefersReducedMotion() ? 0 : 450,
      ease: "outQuad",
      onUpdate: () =>
        view.current?.setColor(now.lerpColors(from, to, mix.amount)),
      onComplete: () => view.current?.setColor(now.copy(to)),
    });
    return () => {
      painting.cancel();
    };
  }, [color]);

  useEffect(() => {
    if (!view.current) return;
    view.current.pose.apart = apart;
    view.current.draw();
  }, [apart]);

  const goTo = (pose: Partial<ProductView["pose"]>, seconds = 0.7) => {
    const made = view.current;
    if (!made) return;
    gsap.to(made.pose, {
      ...pose,
      duration: prefersReducedMotion() ? 0 : seconds,
      ease: "power3.out",
      overwrite: true,
      onUpdate: made.draw,
      onComplete: made.draw,
    });
  };
  const by = (steps: number) =>
    goTo({ turn: (view.current?.pose.turn ?? 0) + steps * STEP });
  const reset = () => {
    // The short way round.
    const now = view.current?.pose.turn ?? 0;
    const round = Math.round((now - REST.turn) / (Math.PI * 2)) * Math.PI * 2;
    goTo(
      { turn: REST.turn + round, tilt: REST.tilt, x: 0, y: 0, zoom: 1 },
      0.9,
    );
  };
  const zoom = (times: number) => {
    const now = view.current?.pose.zoom ?? 1;
    goTo({ zoom: gsap.utils.clamp(ZOOM.least, ZOOM.most, now * times) }, 0.4);
  };
  useImperativeHandle(turn, () => ({
    by,
    zoom,
    reset,
    picture: () => view.current?.picture(),
  }));

  const isFree = !!free;
  // The wheel scrolls the page. With Ctrl, or two fingers on a trackpad, it comes closer.
  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !isFree) return;
    const onWheel = (event: WheelEvent) => {
      const made = view.current;
      if (!made || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      gsap.killTweensOf(made.pose);
      scaleBy(made, Math.exp(-event.deltaY * 0.01));
      made.draw();
    };
    surface.addEventListener("wheel", onWheel, { passive: false });
    return () => surface.removeEventListener("wheel", onWheel);
  }, [isFree]);

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (view.current) gsap.killTweensOf(view.current.pose);
    const at = { x: event.clientX, y: event.clientY };
    fingers.current.set(event.pointerId, at);
    grab.current = { speed: 0 };
  };
  const onPointerMove = (event: PointerEvent) => {
    const made = view.current;
    if (!grab.current || !made) return;
    const held = fingers.current;
    const before = held.get(event.pointerId);
    if (!before) return;
    const x = event.clientX - before.x;
    const y = event.clientY - before.y;
    const other = [...held].find(([id]) => id !== event.pointerId)?.[1];
    held.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (free && other) {
      // Two fingers move it, and bring it closer when they part.
      const apart = (p: { x: number; y: number }) =>
        Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      scaleBy(
        made,
        apart({ x: event.clientX, y: event.clientY }) / apart(before),
      );
      moveBy(made, x / 2, y / 2);
      made.draw();
      return;
    }
    if (free === "move" || (free && (event.shiftKey || event.buttons === 2))) {
      moveBy(made, x, y);
      made.draw();
      return;
    }
    const most = free ? FREE_TILT : TILT;
    made.pose.turn += x * PER_PIXEL;
    made.pose.tilt = gsap.utils.clamp(
      -most,
      most,
      made.pose.tilt + y * PER_PIXEL * 0.6,
    );
    made.draw();
    grab.current.speed = x;
  };
  /** It keeps turning a little after a quick drag. */
  const letGo = (event: PointerEvent) => {
    fingers.current.delete(event.pointerId);
    if (fingers.current.size) return;
    const speed = grab.current?.speed ?? 0;
    grab.current = undefined;
    const made = view.current;
    if (!made || Math.abs(speed) < 2 || prefersReducedMotion()) return;
    goTo({ turn: made.pose.turn + speed * PER_PIXEL * 9 }, 1.1);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const made = view.current;
    const [x, y] = arrows[event.key] ?? [0, 0];
    const times = { "+": 1.3, "=": 1.3, "-": 1 / 1.3 }[event.key];
    if (!made || !(x || (free && (y || times)))) return;
    // The browser's own shortcuts stay.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (times) zoom(times);
    else if (free && (free === "move" || event.shiftKey))
      goTo({
        x: within(FURTHEST, made.pose.x + x * 0.2),
        y: within(FURTHEST, made.pose.y - y * 0.2),
      });
    else if (y) goTo({ tilt: within(FREE_TILT, made.pose.tilt + y * STEP) });
    else by(x);
  };

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      aria-hidden={!live}
      tabIndex={live ? 0 : -1}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onDoubleClick={reset}
      onContextMenu={(event) => free && event.preventDefault()}
      onKeyDown={onKeyDown}
      className={`absolute inset-0 size-full ${free === "move" ? "touch-none" : "touch-pan-y"} cursor-grab rounded-card active:cursor-grabbing ${live ? "" : "pointer-events-none opacity-0"}`}
    />
  );
}
