import gsap from "gsap";
import type { Group } from "three";
import { prefersReducedMotion } from "@/motion/reduced-motion";

const STIFF = 90;
const DAMP = 7;
const MOST = 0.9;

/** The awnings' flaps swing when the street moves past, and come to rest by themselves. */
export function createBreeze(flaps: () => Group[], onMove: () => void) {
  let angle = 0;
  let speed = 0;

  const step = (_time: number, ms: number) => {
    if (!angle && !speed) return;
    const seconds = Math.min(ms, 32) / 1000;
    speed += (-STIFF * angle - DAMP * speed) * seconds;
    angle = gsap.utils.clamp(-MOST, MOST, angle + speed * seconds);
    if (Math.abs(angle) < 0.002 && Math.abs(speed) < 0.02) angle = speed = 0;
    flaps().forEach((group, i) => {
      // Neighbours are never quite in step.
      group.rotation.x = angle * (1 - (i % 3) * 0.18);
    });
    onMove();
  };
  gsap.ticker.add(step);

  return {
    push(force: number) {
      if (prefersReducedMotion()) return;
      speed = gsap.utils.clamp(-9, 9, speed + force);
    },
    stop: () => gsap.ticker.remove(step),
  };
}
