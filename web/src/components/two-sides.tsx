"use client";

import { type ReactNode, useState } from "react";

export type SideId = "customer" | "vendor";
type Side = {
  title: string;
  text: string;
  picture: ReactNode;
  /** `typing` stops the sides from moving once someone fills in the form. */
  form: (typing: () => void) => ReactNode;
};

const looks = {
  // Yellow stays yellow in the dark theme, so everything on it keeps its light colours.
  customer: "scheme-light bg-sun",
  vendor: "bg-sky",
};

/** Buyer on one side, vendor on the other. Pointing at a side or pressing it opens it. */
export function TwoSides({
  start,
  sides,
}: {
  start: SideId;
  sides: Record<SideId, Side>;
}) {
  const [open, setOpen] = useState(start);
  const [typing, setTyping] = useState(false);

  return (
    <main className="flex min-h-svh flex-wrap">
      {(["customer", "vendor"] as const).map((id) => {
        const { title, text, form, picture } = sides[id];
        const isOpen = open === id;
        const show = () => {
          if (isOpen) return;
          setOpen(id);
          setTyping(false);
        };
        return (
          // biome-ignore lint/a11y/useKeyWithClickEvents: pressing anywhere is an extra, the heading is a button
          <section
            key={id}
            aria-label={title}
            onMouseEnter={typing ? undefined : show}
            onClick={show}
            className={`flex min-w-[min(340px,100%)] basis-0 flex-col overflow-hidden px-5 pt-28 text-ink transition-[flex-grow] duration-500 ease-[cubic-bezier(0.3,1,0.4,1)] sm:px-10 ${looks[id]} ${isOpen ? "grow-3" : "grow-2"}`}
          >
            <h1 className="text-[clamp(40px,5vw,64px)] leading-[0.96] font-extrabold tracking-[-0.035em]">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={show}
                className="text-left"
              >
                {title}
              </button>
            </h1>
            <p className="mt-3 mb-6 max-w-[38ch] text-[19px]">{text}</p>
            {isOpen && (
              <div className="max-w-105 pb-10">
                {form(() => setTyping(true))}
              </div>
            )}
            <div className="mt-auto max-sm:hidden">{picture}</div>
          </section>
        );
      })}
    </main>
  );
}
