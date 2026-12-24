/** Read when an animation starts, so a change in the system's settings counts at once. */
export const prefersReducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;
