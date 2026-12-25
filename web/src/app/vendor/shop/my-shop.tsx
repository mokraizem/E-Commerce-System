"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { TurningStall } from "@/components/turning-stall";
import type { Product, Shop } from "@/lib/market";
import { type AwningId, awnings, SIGN_LENGTH } from "@/lib/stalls";
import { saveAwning, saveClosed, saveName } from "./actions";

const AWAY = "We can't reach the market right now. Try again soon.";
const AWNING_TYPE = "application/x-market-awning";

type Props = {
  saved: Shop;
  /** What customers see on the counter. */
  goods: Product[];
};
type Answer = { error: string } | undefined;

/** The shop's own stall. What changes on it here, customers see at once. */
export function MyShop({ saved, goods }: Props) {
  const [name, setName] = useState(saved.name);
  const [awning, setAwning] = useState(saved.awning);
  const [closed, setClosed] = useState(saved.closed);
  // Pointing at a colour tries it on.
  const [tried, setTried] = useState<AwningId>();
  const [over, setOver] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const queue = useRef(Promise.resolve());

  useEffect(() => setAwning(saved.awning), [saved.awning]);
  useEffect(() => setClosed(saved.closed), [saved.closed]);

  /** One after the other, so the last press is also what is saved last. */
  function send(save: () => Promise<Answer>, done: string, undo?: () => void) {
    setNote("");
    setError("");
    queue.current = queue.current.then(async () => {
      const failed = await save().catch(() => ({ error: AWAY }));
      if (!failed) return setNote(done);
      setError(failed.error);
      undo?.();
    });
  }

  function paint(next: AwningId) {
    if (next === awning) return;
    setAwning(next);
    send(
      () => saveAwning(next),
      "Your new awning is up.",
      () => setAwning(saved.awning),
    );
  }

  function turnSign(next: boolean) {
    setClosed(next);
    send(
      () => saveClosed(next),
      next ? "Your shutter is down." : "People can buy from you again.",
      () => setClosed(!next),
    );
  }

  const written = name.trim();

  return (
    <main className="flex min-h-svh flex-col overflow-clip bg-sky pt-26">
      <div className="page-width flex flex-auto flex-wrap items-end gap-x-18 gap-y-8">
        <div className="min-w-0 grow-999 basis-105 self-center py-8 max-sm:basis-full max-sm:pt-0">
          <h1 className="text-[clamp(44px,5.6vw,76px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
            {closed ? "Your shop is closed" : "Your shop is open"}
          </h1>
          <p className="mt-5 max-w-[44ch] text-[19px]">
            {closed
              ? "Customers can look, but they cannot buy until you open again. Orders you already have stay open."
              : "Change the sign or the awning and customers see it at once. Close the shop when you are away."}
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(() => saveName(written), "Your new sign is up.");
            }}
            className="mt-7 flex max-w-130 flex-wrap items-end gap-2"
          >
            <TextField
              label="Name on the sign"
              maxLength={SIGN_LENGTH}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
                setNote("");
              }}
              autoComplete="off"
              className="flex-[1_1_240px]"
            />
            <Button
              type="submit"
              disabled={!written || written === saved.name}
              className="min-h-14"
            >
              Change the sign
            </Button>
          </form>
          {/* biome-ignore lint/a11y/useSemanticElements: a row of toggles, not form fields */}
          <div
            role="group"
            aria-label="Awning colour"
            className="mt-5 -ml-1.5 flex flex-wrap gap-1"
          >
            {awnings.map(({ id, label, dot }) => (
              <button
                key={id}
                type="button"
                draggable
                title={label}
                aria-label={label}
                aria-pressed={id === awning}
                onDragStart={(event) =>
                  event.dataTransfer.setData(AWNING_TYPE, id)
                }
                onPointerEnter={({ pointerType }) =>
                  pointerType === "mouse" && setTried(id)
                }
                onPointerLeave={() => setTried(undefined)}
                onClick={() => paint(id)}
                className="group grid size-13 place-items-center rounded-full"
              >
                <span
                  className="size-8.5 rounded-full ring-ink ring-offset-3 ring-offset-sky transition group-hover:scale-112 group-aria-pressed:ring-3"
                  style={{ background: dot }}
                />
              </button>
            ))}
          </div>
          <div className="min-h-14 pt-3 font-semibold">
            <p role="status">{note}</p>
            <p role="alert" className="text-alert">
              {error}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => turnSign(!closed)}
              className="min-h-14 px-7.5 text-[19px]"
            >
              {closed ? "Open the shop" : "Close for a while"}
            </Button>
            <Link
              href={`/shops/${saved.handle}`}
              className="inline-flex min-h-14 items-center rounded-full bg-ink/8 px-6 font-semibold transition hover:bg-ink/14 active:scale-97"
            >
              See it as customers do
            </Link>
          </div>
        </div>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra, the buttons do the same */}
        <div
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes(AWNING_TYPE)) return;
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
              setOver(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            const dropped = event.dataTransfer.getData(AWNING_TYPE);
            const found = awnings.find((a) => a.id === dropped);
            if (found) paint(found.id);
          }}
          className={`mx-auto w-full max-w-105 flex-[0_1_420px] transition-transform duration-400 ease-settle max-sm:order-first max-sm:max-w-50 ${over ? "-translate-y-3" : ""}`}
        >
          <TurningStall
            shop={{
              ...saved,
              name: written || "Your shop",
              awning: tried ?? awning,
              closed,
            }}
            goods={goods}
          />
        </div>
      </div>
    </main>
  );
}
