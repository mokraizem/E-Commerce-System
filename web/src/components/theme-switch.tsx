"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme";

type Theme = "light" | "dark";

const darkSystem = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

const systemTheme = (): Theme =>
  matchMedia(darkSystem).matches ? "dark" : "light";

const currentTheme = () =>
  (document.documentElement.dataset.theme as Theme | undefined) ??
  systemTheme();

function subscribe(listener: () => void) {
  const system = matchMedia(darkSystem);
  listeners.add(listener);
  system.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    system.removeEventListener("change", listener);
  };
}

/** The theme on screen. Unknown on the server. */
function useTheme() {
  return useSyncExternalStore(subscribe, currentTheme, () => undefined);
}

/** Choosing the system's own theme goes back to following the system. */
function setTheme(theme: Theme) {
  const follow = theme === systemTheme();
  if (follow) delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    if (follow) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked. The choice lasts until the page closes.
  }
  for (const listener of listeners) listener();
}

export function ThemeSwitch() {
  const dark = useTheme() === "dark";
  return (
    <button
      type="button"
      aria-label="Dark theme"
      aria-pressed={dark}
      title={dark ? "Use the light theme" : "Use the dark theme"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="grid size-11 flex-none place-items-center rounded-full hover:bg-ink/9"
    >
      {/* The dark theme shows a sun, the light one a moon. */}
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-current stroke-current"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="5" stroke="none" />
            <path
              d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        )}
      </svg>
    </button>
  );
}
