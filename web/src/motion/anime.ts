import { engine } from "animejs";
import gsap from "gsap";

// Anime.js runs on GSAP's clock. Always import it from here, so there is only ever one clock.
engine.useDefaultMainLoop = false;
gsap.ticker.add(() => engine.update());

export * from "animejs";
