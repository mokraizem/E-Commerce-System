"use client";

import * as m from "motion/react-m";
import { methods as names } from "@/lib/market";
import type { MarketMethod } from "@/lib/office-types";
import { stopMethods } from "./actions";
import { Problem, Section, useChange } from "./parts";

function aboutOf({ id, on, connected, test }: MarketMethod) {
  if (!connected)
    return id === "cash"
      ? "Not built yet. The market first needs a way to collect its commission on cash."
      : "No payment company is connected yet, so nobody can pay this way.";
  if (!on) return "Off. No shop can take it, whatever the shop chose.";
  return test
    ? "On, as a test. Orders go through, but no money moves."
    : "On, in every shop that takes it.";
}

/** A switch for each way to pay. It counts for all shops at once. */
export function Payments({ saved }: { saved: MarketMethod[] }) {
  const { error, busy, run } = useChange();
  const flip = ({ id, on }: MarketMethod) => {
    const off = saved.filter((m) => (m.id === id ? on : !m.on));
    run(() => stopMethods(off.map((m) => m.id)));
  };
  return (
    <Section id="payments" title="Ways to pay">
      <p className="mb-4 max-w-[60ch]">
        This counts for the whole market. What one shop takes is set inside that
        shop.
      </p>
      <ul className="border-t-2 border-ink">
        {saved.map((method) => {
          const { id, connected } = method;
          const on = method.on && connected;
          return (
            <li key={id} className="border-b border-ink/15">
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={names[id]}
                aria-describedby={`${id}-state`}
                disabled={!connected || busy}
                onClick={() => flip(method)}
                className="group flex min-h-20 w-full items-center gap-6 py-3 text-left"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-16 flex-none rounded-full bg-[light-dark(#8a9297,#7d9296)] p-1 transition group-enabled:group-hover:scale-105 group-disabled:opacity-40 group-aria-checked:justify-end group-aria-checked:bg-[#1f7a41]"
                >
                  <m.span
                    layout
                    transition={{
                      type: "spring",
                      bounce: 0.35,
                      duration: 0.45,
                    }}
                    className="size-7 rounded-full bg-white"
                  />
                </span>
                <span>
                  <strong className="block text-lead">{names[id]}</strong>
                  <span id={`${id}-state`}>{aboutOf(method)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Problem>{error}</Problem>
    </Section>
  );
}
