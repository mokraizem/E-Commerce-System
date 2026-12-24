"use client";

import { useState } from "react";
import { signInAdmin } from "@/app/actions";
import { AccountForm } from "@/components/account-form";
import { Stall } from "@/components/stall";
import type { AwningId } from "@/lib/stalls";

// A picture of the market, not its real shops.
const stalls = [
  { id: "audio", name: "North Audio" },
  { id: "kiln", name: "Kiln & Co" },
  { id: "desk", name: "Desk Dept" },
  { id: "sap", name: "Sapling" },
  { id: "toys", name: "Little Wheels" },
  { id: "paper", name: "Paper Street" },
] as const;

/** The closed market at night. Pointing at a stall lights it, and signing in lights them all. */
export function OfficeSignIn() {
  const [lit, setLit] = useState<Partial<Record<AwningId, boolean>>>({
    kiln: true,
  });
  const light = (id: AwningId, on: boolean) =>
    setLit((old) => ({ ...old, [id]: on }));

  return (
    <main className="scheme-dark flex min-h-svh flex-col overflow-hidden bg-[#0f3a42] text-white">
      <div className="grid grow place-items-center px-5 pt-12 pb-38">
        <div className="w-full max-w-110">
          <h1 className="text-[clamp(40px,5vw,60px)] leading-[0.96] font-extrabold tracking-[-0.035em]">
            Market office
          </h1>
          <p className="mt-3 mb-7 text-[19px]">
            Only admins can sign in here. Shops and customers have their own
            page.
          </p>
          <AccountForm
            action={signInAdmin}
            button="Sign in"
            buttonClass="scheme-light bg-sun! text-ink! hover:bg-sun/85!"
          />
        </div>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a row of toggles, not form fields */}
      <div
        role="group"
        aria-label="The shops"
        className="flex-none border-t-8 border-[#1c4f58] bg-[#0b2c32]"
      >
        <div className="page-width -mt-30 flex h-65 justify-center gap-5">
          {stalls.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-label={name}
              aria-pressed={!!lit[id]}
              onMouseEnter={() => light(id, true)}
              onClick={() => light(id, !lit[id])}
              className="max-w-45 min-w-32 flex-1 self-start transition-[filter] duration-500 not-aria-pressed:brightness-[0.42] not-aria-pressed:saturate-[0.7]"
            >
              <Stall awning={id} name={name} stocked />
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
