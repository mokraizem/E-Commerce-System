"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type PointerEvent, useEffect, useRef } from "react";
import { Color } from "three";
import type { Product } from "@/lib/market";
import { STALL } from "@/lib/stalls";
import { animate } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";
import { createBreeze } from "@/three/breeze";
import { canUse3D } from "@/three/can-use-3d";
import { createStage } from "@/three/stage";
import { createWorkshop } from "@/three/stall";

gsap.registerPlugin(ScrollTrigger);

const FURTHEST = 0.85; // radians either way

type Props = {
  /** The awning's colour. */
  color: string;
  name: string;
  /** What stands on the counter. Read once. */
  goods?: Product[];
  /** The shutter is down. */
  closed?: boolean;
  live: boolean;
  onLive: (live: boolean) => void;
};

type Scene = {
  paint: (color: string) => void;
  write: (name: string) => void;
  close: (closed: boolean) => void;
  turnTo: (angle: number) => void;
  settle: () => void;
};

/** One stall that can be turned by hand. */
export default function Stall3D(props: Props) {
  const { color, name, goods, closed = false, live, onLive } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene>(undefined);
  const first = useRef({ color, name, goods, closed });
  const grab = useRef<{ x: number; angle: number }>(undefined);
  const angle = useRef(0);

  useEffect(() => {
    const surface = canvas.current;
    const parent = surface?.parentElement;
    if (!surface || !parent || !canUse3D()) return;

    const stage = createStage(surface);
    const workshop = createWorkshop(() => stage.invalidate(true));
    const { color, name, goods, closed } = first.current;
    const model = workshop.build(color, name, goods);
    model.shut(Number(closed));
    stage.scene.add(model.group);
    stage.light(0, 0);
    const breeze = createBreeze(
      () => [model.flaps],
      () => stage.invalidate(),
    );

    const measure = () => {
      const { width, height } = parent.getBoundingClientRect();
      stage.resize(width, height);
      // The canvas is wider than the picture by 18% on each side, so a turned stall fits.
      stage.setView({
        scale: width / 1.36 / STALL.width,
        x: 0,
        bottom: STALL.bottom,
      });
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(parent);

    const turnTo = (next: number) => {
      const before = angle.current;
      angle.current = gsap.utils.clamp(-FURTHEST, FURTHEST, next);
      model.group.rotation.y = angle.current;
      breeze.push((angle.current - before) * 5);
      stage.invalidate(true);
    };
    const turn = { angle: 0 };

    // The stall turns to face you as you scroll to it.
    const scroll = ScrollTrigger.create({
      trigger: parent,
      start: "top bottom",
      end: "center center",
      onUpdate: ({ progress }) => {
        if (grab.current || prefersReducedMotion()) return;
        turnTo((1 - progress) * -0.7);
      },
    });
    // The filters above change the height of the page, which moves the stall.
    const page = new ResizeObserver(() => scroll.refresh());
    page.observe(document.body);
    if (!prefersReducedMotion()) turnTo((1 - scroll.progress) * -0.7);

    const now = new Color(color);
    const shutter = { down: Number(closed) };
    let rolling: { cancel: () => unknown } | undefined;
    let painting: { cancel: () => unknown } | undefined;
    scene.current = {
      paint(next) {
        const from = now.clone();
        const to = new Color(next);
        const mix = { amount: 0 };
        painting?.cancel();
        painting = animate(mix, {
          amount: 1,
          duration: prefersReducedMotion() ? 0 : 420,
          ease: "outQuad",
          onUpdate: () => {
            model.setPaint(now.lerpColors(from, to, mix.amount));
            stage.invalidate();
          },
          onComplete: () => {
            model.setPaint(now.copy(to));
            stage.invalidate();
          },
        });
        breeze.push(3);
      },
      write(words) {
        model.write(words);
        stage.invalidate();
      },
      close(closed) {
        const down = Number(closed);
        if (shutter.down === down && !rolling) return;
        rolling?.cancel();
        rolling = animate(shutter, {
          down,
          duration: prefersReducedMotion() ? 0 : 700,
          ease: closed ? "outBounce" : "inOutQuad",
          onUpdate: () => {
            model.shut(shutter.down);
            stage.invalidate(true);
          },
          onComplete: () => {
            model.shut(down);
            stage.invalidate(true);
          },
        });
        breeze.push(closed ? 4 : 2);
      },
      turnTo,
      settle() {
        turn.angle = angle.current;
        gsap.to(turn, {
          angle: 0,
          duration: prefersReducedMotion() ? 0 : 1.1,
          ease: "elastic.out(1, 0.55)",
          onUpdate: () => turnTo(turn.angle),
          overwrite: true,
        });
      },
    };

    const onLost = (event: Event) => {
      event.preventDefault();
      onLive(false);
    };
    surface.addEventListener("webglcontextlost", onLost);
    const frame = requestAnimationFrame(() => onLive(true));

    return () => {
      cancelAnimationFrame(frame);
      onLive(false);
      surface.removeEventListener("webglcontextlost", onLost);
      scene.current = undefined;
      gsap.killTweensOf(turn);
      painting?.cancel();
      page.disconnect();
      rolling?.cancel();
      scroll.kill();
      sizes.disconnect();
      breeze.stop();
      workshop.dispose();
      stage.dispose();
    };
  }, [onLive]);

  useEffect(() => scene.current?.paint(color), [color]);
  useEffect(() => scene.current?.write(name), [name]);
  useEffect(() => scene.current?.close(closed), [closed]);

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { x: event.clientX, angle: angle.current };
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!grab.current) return;
    const { x, angle: start } = grab.current;
    scene.current?.turnTo(start + (event.clientX - x) * 0.006);
  };
  const letGo = () => {
    if (!grab.current) return;
    grab.current = undefined;
    scene.current?.settle();
  };

  return (
    <canvas
      ref={canvas}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      className={`size-full touch-pan-y cursor-grab active:cursor-grabbing ${live ? "" : "pointer-events-none opacity-0"}`}
    />
  );
}
