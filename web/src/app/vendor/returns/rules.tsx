"use client";

import { type CSSProperties, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { TextArea } from "@/components/text-field";
import { FEWEST_DAYS, MOST_DAYS } from "@/lib/returns";
import { saveRules } from "./actions";

const AWAY = "We can't reach the market right now. Try again soon.";

type RulesInput = { days: number; address: string };

/** How long people have to send something back, and where it goes. */
export function Rules({ saved }: { saved: RulesInput }) {
  const [rules, setRules] = useState(saved);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const { days, address } = rules;
  const isSame = days === saved.days && address.trim() === saved.address;
  const fill = ((days - FEWEST_DAYS) / (MOST_DAYS - FEWEST_DAYS)) * 100;

  return (
    <section
      aria-label="Your rules"
      className="page-width pt-22 pb-24 [--color-field:var(--color-fill)]"
    >
      <h2 className="text-title text-balance">
        How people send things back to you
      </h2>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          start(async () => {
            const answer = await saveRules(rules).catch(() => ({
              error: AWAY,
            }));
            setError(answer.error ?? "");
          });
        }}
        className="mt-6 flex flex-wrap items-end gap-x-10 gap-y-6"
      >
        <label className="min-w-0 flex-[1_1_330px] max-sm:basis-full">
          <span className="block font-semibold">
            Days they have, from when it arrives
          </span>
          <span className="flex min-h-14 items-center gap-4">
            <input
              type="range"
              min={FEWEST_DAYS}
              max={MOST_DAYS}
              value={days}
              onChange={(event) =>
                setRules({ ...rules, days: Number(event.target.value) })
              }
              style={{ "--fill": `${fill}%` } as CSSProperties}
              className="min-w-0 flex-1"
            />
            <strong className="min-w-23 text-2xl tabular-nums">
              {days} days
            </strong>
          </span>
        </label>
        <TextArea
          label="Where the boxes go"
          rows={2}
          maxLength={300}
          placeholder="Name, street and city"
          autoComplete="street-address"
          value={address}
          onChange={(event) =>
            setRules({ ...rules, address: event.target.value })
          }
          className="min-w-0 flex-[2_1_420px] max-sm:basis-full"
        />
        <Button
          type="submit"
          disabled={busy || isSame}
          className="min-h-14 text-[19px]"
        >
          {busy ? "One moment" : isSame && address ? "Saved" : "Save"}
        </Button>
      </form>
      <p role="alert" className="mt-3 min-h-6.25 font-semibold text-alert">
        {error}
      </p>
      <p className="max-w-[62ch] text-muted">
        Your shop page says how many days people have. A change counts for what
        arrives from now on. Only people who send you something see the address.
        You pay the courier for things that are broken, wrong or different from
        your photos. Someone who changed their mind pays it themself.
      </p>
    </section>
  );
}
