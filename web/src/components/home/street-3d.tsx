"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type RefObject, useEffect, useRef } from "react";
import { STALL } from "@/lib/stalls";
import { animate, stagger } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";
import { createBreeze } from "@/three/breeze";
import { createStage } from "@/three/stage";
import { createWorkshop } from "@/three/stall";
import type { StreetStall } from "./street";

gsap.registerPlugin(ScrollTrigger);

type Props = {
  stalls: StreetStall[];
  /** Scrolls sideways and holds the links. Their still pictures say where each stall stands. */
  scroller: RefObject<HTMLElement | null>;
  section: RefObject<HTMLElement | null>;
  /** The stall that is pointed at, or -1. */
  active: number;
  /** Says when the stalls can take the place of the pictures, and when they can't. */
  onLive: (live: boolean) => void;
};

export default function Street3D(props: Props) {
  const { stalls, scroller, section, active, onLive } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const lift = useRef<(index: number) => void>(undefined);

  useEffect(() => {
    const surface = canvas.current;
    const street = scroller.current;
    const place = section.current;
    if (!surface || !street || !place) return;

    const stage = createStage(surface);
    const workshop = createWorkshop(() => stage.invalidate(true));
    const models = stalls.map(({ color, name, products, closed }) => {
      const model = workshop.build(color, name, products);
      model.shut(Number(closed));
      return model;
    });
    stage.scene.add(...models.map((m) => m.group));
    const breeze = createBreeze(
      () => models.map((m) => m.flaps),
      () => stage.invalidate(),
    );

    let scale = 1;
    const walk = () =>
      stage.setView({
        x: (street.scrollLeft + street.clientWidth / 2) / scale,
      });

    /** Puts every stall where its still picture is. */
    const measure = () => {
      const pictures = [...street.querySelectorAll("[data-picture]")];
      const box = street.getBoundingClientRect();
      const first = pictures[0]?.getBoundingClientRect();
      if (!first) return;
      scale = first.width / STALL.width;
      const centres = pictures.map((picture) => {
        const { left, width } = picture.getBoundingClientRect();
        return (left - box.left + street.scrollLeft + width / 2) / scale;
      });
      models.forEach(({ group }, i) => {
        group.position.x = centres[i] ?? 0;
      });
      stage.resize(box.width, box.height);
      stage.light(centres[0] ?? 0, centres.at(-1) ?? 0);
      stage.setView({
        scale,
        bottom: STALL.bottom - (box.bottom - first.bottom) / scale,
      });
      walk();
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(street);

    let last = street.scrollLeft;
    const onWalk = () => {
      breeze.push((street.scrollLeft - last) * 0.03);
      last = street.scrollLeft;
      walk();
    };
    street.addEventListener("scroll", onWalk, { passive: true });

    // Scrolling away shows the stalls from higher up, so you look down onto the counters.
    const scroll = ScrollTrigger.create({
      trigger: place,
      start: "top top",
      end: "bottom top",
      onUpdate: ({ progress, getVelocity }) => {
        breeze.push(getVelocity() * 0.0006);
        if (prefersReducedMotion()) return;
        stage.eye.y = progress * 190;
        stage.invalidate();
      },
    });

    const look = gsap.quickTo(stage.eye, "x", {
      duration: 0.6,
      ease: "power2.out",
      onUpdate: () => stage.invalidate(),
    });
    const onPoint = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
      look((event.clientX / innerWidth - 0.5) * 150);
    };
    place.addEventListener("pointermove", onPoint);

    const move = (index: number, up: boolean) => {
      const model = models[index];
      if (!model) return;
      const instant = prefersReducedMotion();
      animate(model.group.position, {
        y: up ? 7 : 0,
        duration: instant ? 0 : 420,
        ease: "outBack(1.6)",
        onUpdate: () => stage.invalidate(true),
      });
      if (!up || instant || !model.goods.length || stalls[index]?.closed)
        return;
      animate(
        model.goods.map((item) => item.position),
        {
          y: [STALL.counter, STALL.counter + 9, STALL.counter],
          duration: 460,
          delay: stagger(70),
          ease: "inOutQuad",
          onUpdate: () => stage.invalidate(true),
        },
      );
    };
    let raised = -1;
    lift.current = (index) => {
      if (index === raised) return;
      move(raised, false);
      move(index, true);
      raised = index;
    };

    const onLost = (event: Event) => {
      event.preventDefault();
      onLive(false);
    };
    surface.addEventListener("webglcontextlost", onLost);

    // Two frames later the first drawing is on the screen.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        onLive(true);
        breeze.push(5);
      });
    });

    return () => {
      cancelAnimationFrame(frame);
      onLive(false);
      surface.removeEventListener("webglcontextlost", onLost);
      place.removeEventListener("pointermove", onPoint);
      street.removeEventListener("scroll", onWalk);
      scroll.kill();
      look.tween.kill();
      sizes.disconnect();
      breeze.stop();
      workshop.dispose();
      stage.dispose();
    };
  }, [stalls, scroller, section, onLive]);

  useEffect(() => lift.current?.(active), [active]);

  return (
    <canvas
      ref={canvas}
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
