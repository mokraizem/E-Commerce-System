"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { pagesOf } from "@/lib/pages";
import type { VendorShop, Viewer } from "@/lib/session";
import { lookOf, paintOf } from "@/lib/stalls";
import { SignOut } from "./sign-out";

const states: Record<VendorShop["status"], string> = {
  waiting: "Waiting for approval",
  declined: "Not approved yet",
  open: "Open",
  paused: "Paused by an admin",
};

/** A vendor's menu has the colours of their stall. */
const paints = {
  customer: {
    "--shop": "#ffce1f",
    "--on-shop": "#15181a",
    "--tint": "#fff0b5",
  },
  admin: { "--shop": "#0f3a42", "--on-shop": "#ffffff", "--tint": "#d8e8e9" },
};

function faceOf(viewer: Viewer) {
  if (viewer.role === "vendor" && viewer.shop) {
    const { name, awning, status, closed } = viewer.shop;
    return {
      name,
      paint: paintOf(lookOf(awning)),
      state: status === "open" && closed ? "Closed for now" : states[status],
    };
  }
  const isAdmin = viewer.role === "admin";
  return {
    name: isAdmin ? "Admin" : viewer.name || viewer.email,
    paint: paints[isAdmin ? "admin" : "customer"] as CSSProperties,
    state: "",
  };
}

const row =
  "relative flex min-h-11 w-full items-center rounded-sheet-inner px-4 text-left font-semibold -outline-offset-3";

type Props = {
  viewer: Viewer;
  /** Shows the name beside the round letter, where there is room. */
  named?: boolean;
};

/** Who is signed in, every page they can open, and signing out. */
export function AccountMenu({ viewer, named }: Props) {
  const [isOpen, setOpen] = useState(false);
  const [over, setOver] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const now = usePathname();
  const { name, paint, state } = faceOf(viewer);

  useEffect(() => {
    if (!isOpen) return;
    const onPress = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [isOpen]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && isOpen) {
      setOpen(false);
      button.current?.focus();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    if (!isOpen) return setOpen(true);
    const stops = [
      ...(box.current?.querySelectorAll<HTMLElement>("button,a") ?? []),
    ];
    const place = stops.indexOf(document.activeElement as HTMLElement);
    stops[(place + step + stops.length) % stops.length]?.focus();
  }

  const face = (size: string) => (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full bg-(--shop) font-bold text-(--on-shop) uppercase ${size}`}
    >
      {Array.from(name)[0]}
    </span>
  );
  const highlight = (key: string) =>
    over === key && (
      <m.span
        layoutId={`${id}-row`}
        transition={{ type: "spring", bounce: 0.2, duration: 0.3 }}
        className="absolute inset-0 bg-ink/9"
        style={{ borderRadius: 20 }}
      />
    );
  const point = (key: string) => ({
    onMouseEnter: () => setOver(key),
    onFocus: () => setOver(key),
  });

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: keys move between the buttons and links inside
    <div
      ref={box}
      onKeyDown={onKeyDown}
      onBlur={({ relatedTarget }) => {
        if (relatedTarget && !box.current?.contains(relatedTarget))
          setOpen(false);
      }}
      style={paint}
      className="relative flex-none"
    >
      <button
        ref={button}
        type="button"
        aria-label={`Menu of ${name}`}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setOpen(!isOpen)}
        className="flex min-h-11 items-center gap-2 rounded-full pr-3 pl-1 hover:bg-ink/9 aria-expanded:bg-ink/9 max-sm:gap-1 max-sm:pr-1.5"
      >
        {face("size-9")}
        {named && (
          <span className="max-w-32 truncate font-semibold max-md:hidden">
            {name}
          </span>
        )}
        <svg
          viewBox="0 0 12 8"
          aria-hidden="true"
          className={`w-3 flex-none fill-none stroke-current stroke-2 transition-transform ${isOpen ? "rotate-180" : ""}`}
        >
          <path d="m1.5 1.5 4.5 4.5 4.5-4.5" strokeLinecap="round" />
        </svg>
      </button>
      <AnimatePresence>
        {isOpen && (
          <m.div
            id={id}
            data-lenis-prevent
            // Rolls down like the awning of a stall.
            initial={{ clipPath: "inset(0% -20% 100% -20%)" }}
            animate={{ clipPath: "inset(0% -20% -20% -20%)" }}
            exit={{ clipPath: "inset(0% -20% 100% -20%)", opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.3, 1, 0.4, 1] }}
            onMouseLeave={() => setOver("")}
            className="absolute top-[calc(100%+12px)] -left-1.5 max-h-[calc(100dvh-96px)] w-80 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-card bg-raised text-ink shadow-[0_18px_50px_rgb(10_50_70/0.28)]"
          >
            <div className="scheme-light bg-(--tint) pb-4 text-ink">
              <Awning />
              <div className="mt-4 flex items-center gap-3 px-5">
                {face("size-12 text-[21px]")}
                <div className="min-w-0 leading-snug">
                  <strong className="block truncate text-[19px]">{name}</strong>
                  <span className="block truncate text-small">
                    {viewer.email}
                  </span>
                  {state && <span className="block text-small">{state}</span>}
                </div>
              </div>
            </div>
            <nav aria-label="Your pages" className="p-2">
              {pagesOf(viewer).map(({ title, pages }) => (
                <div key={title} className="mb-1.5">
                  <p className="px-4 pt-2 pb-1 text-small text-muted">
                    {title}
                  </p>
                  <ul>
                    {pages.map(({ path, name }) => (
                      <li key={path}>
                        <Link
                          href={path}
                          aria-current={now === path ? "page" : undefined}
                          onClick={() => setOpen(false)}
                          {...point(path)}
                          className={`${row} group`}
                        >
                          {highlight(path)}
                          <span className="relative group-aria-[current=page]:underline group-aria-[current=page]:decoration-2 group-aria-[current=page]:underline-offset-4">
                            {name}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div
                {...point("out")}
                className="relative mt-2 border-t border-ink/15 pt-2"
              >
                <div className="relative">
                  {highlight("out")}
                  <SignOut className={row} />
                </div>
              </div>
            </nav>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The edge of a stall's awning, in its colours. */
function Awning() {
  return (
    <div aria-hidden="true" className="flex h-7">
      {Array.from({ length: 10 }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the stripes never change
          key={i}
          className="flex-1 rounded-b-full odd:bg-(--shop) even:bg-white"
        />
      ))}
    </div>
  );
}
