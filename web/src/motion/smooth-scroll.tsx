"use client";

import gsap from "gsap";
import Lenis from "lenis";
import { useEffect } from "react";
import "lenis/dist/lenis.css";

function start() {
  const lenis = new Lenis({ anchors: true, allowNestedScroll: true });
  const step = (seconds: number) => lenis.raf(seconds * 1000);
  gsap.ticker.add(step);
  // Without this, GSAP slows its clock after a slow frame and the page drifts from the wheel.
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(step);
    lenis.destroy();
  };
}

/** Smooth page scrolling on GSAP's clock. With reduced motion, the browser scrolls by itself. */
export function SmoothScroll() {
  useEffect(() => {
    // Lenis has its own reduced-motion setting, but it still glides for several frames.
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", start);
    return () => media.revert();
  }, []);
  return null;
}
