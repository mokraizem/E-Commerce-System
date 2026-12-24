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
import { createProductView, type ProductView, REST } from "@/three/product";

gsap.registerPlugin(ScrollTrigger);

const PER_PIXEL = 0.009; // radians
const TILT = 0.7; // the furthest up or down
const STEP = Math.PI / 6;

export type Turn = { by: (steps: number) => void; reset: () => void };

type Props = {
  /** The address of the 3D file. */
  model: string;
  label: string;
  color?: string;
  /** How far it is taken apart, from 0 to 1. */
  apart?: number;
  live: boolean;
  onLive: (live: boolean) => void;
  turn?: Ref<Turn>;
};

/** A product that can be turned by hand. */
export default function Product3D(props: Props) {
  const { model, label, color, apart = 0, live, onLive, turn } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ProductView>(undefined);
  const first = useRef({ color, apart });
  const paint = useRef<Color>(undefined);
  const grab = useRef<{ x: number; y: number; speed: number }>(undefined);
  first.current = { color, apart };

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
    start(surface, parent).catch(() => onLive(false));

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
    goTo({ turn: REST.turn + round, tilt: REST.tilt }, 0.9);
  };
  useImperativeHandle(turn, () => ({ by, reset }));

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (view.current) gsap.killTweensOf(view.current.pose);
    grab.current = { x: event.clientX, y: event.clientY, speed: 0 };
  };
  const onPointerMove = (event: PointerEvent) => {
    const made = view.current;
    if (!grab.current || !made) return;
    const x = event.clientX - grab.current.x;
    const y = event.clientY - grab.current.y;
    made.pose.turn += x * PER_PIXEL;
    made.pose.tilt = gsap.utils.clamp(
      -TILT,
      TILT,
      made.pose.tilt + y * PER_PIXEL * 0.6,
    );
    made.draw();
    grab.current = { x: event.clientX, y: event.clientY, speed: x };
  };
  /** It keeps turning a little after a quick drag. */
  const letGo = () => {
    const speed = grab.current?.speed ?? 0;
    grab.current = undefined;
    const made = view.current;
    if (!made || Math.abs(speed) < 2 || prefersReducedMotion()) return;
    goTo({ turn: made.pose.turn + speed * PER_PIXEL * 9 }, 1.1);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!steps) return;
    event.preventDefault();
    by(steps);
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
      onKeyDown={onKeyDown}
      className={`absolute inset-0 size-full touch-pan-y cursor-grab rounded-card active:cursor-grabbing ${live ? "" : "pointer-events-none opacity-0"}`}
    />
  );
}
