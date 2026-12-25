"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { money, type SentParcel } from "@/lib/market";
import { nameOf, type ReasonId } from "@/lib/returns";
import { paintOf } from "@/lib/stalls";
import { useDay } from "@/lib/use-here";
import { startReturn } from "../../../actions";
import { Box } from "./box";
import { Why } from "./why";

const DRAG_TYPE = "application/x-market-return";
const AWAY = "We can't reach the market right now. Try again soon.";

export type Chosen = {
  item: SentParcel["items"][number];
  count: number;
  reason?: ReasonId;
  note: string;
};

type Props = { parcel: SentParcel; until: string };

/** The customer puts what goes back into a box, and says why. */
export function SendBack({ parcel, until }: Props) {
  const { id, shop, currency, delivery, returns, items } = parcel;
  const router = useRouter();
  const day = useDay();
  const [chosen, setChosen] = useState<Chosen[]>([]);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  /** A photo of each thing, by its address once it is uploaded. */
  const photos = useRef(new Map<string, Promise<string | undefined>>());
  const left = items.filter((i) => i.left > 0);

  const put = (item: Chosen["item"]) => {
    setError("");
    setChosen((all) =>
      all.some((c) => c.item.id === item.id)
        ? all
        : [...all, { item, count: 1, note: "" }],
    );
  };
  const takeOut = (id: string) => {
    photos.current.delete(id);
    setError("");
    setChosen((all) => all.filter((c) => c.item.id !== id));
  };
  const change = (id: string, part: Partial<Chosen>) => {
    setError("");
    setChosen((all) =>
      all.map((c) => (c.item.id === id ? { ...c, ...part } : c)),
    );
  };

  const goods = chosen.reduce((sum, c) => sum + c.item.price * c.count, 0);
  const isFault = chosen.some((c) => c.reason && c.reason !== "mind");
  // The shop pays the courier once per parcel.
  const wasPaid = returns.some((r) => r.state !== "refused" && r.post > 0);
  const courier = isFault && !wasPaid ? delivery : 0;

  function send() {
    if (!chosen.length) return setError("Put something in the box first.");
    const open = chosen.find((c) => !c.reason);
    if (open)
      return setError(
        `Say why this goes back: ${nameOf({ ...open.item, count: 1 })}.`,
      );
    start(async () => {
      const things = await Promise.all(
        chosen.map(async ({ item, count, reason, note }) => ({
          id: item.id,
          count,
          reason: reason ?? "mind",
          note,
          photo: (await photos.current.get(item.id)) ?? null,
        })),
      );
      const answer = await startReturn(id, things).catch(() => ({
        error: AWAY,
      }));
      if (answer.error !== undefined) return setError(answer.error);
      router.push(`/returns/${answer.data.id}`);
    });
  }

  return (
    <div style={paintOf(shop)}>
      <section
        aria-label="What goes back"
        className="overflow-hidden bg-(--tint) pt-28"
      >
        <div className="page-width flex flex-wrap items-end gap-x-14 gap-y-10">
          <div className="min-w-0 grow-999 basis-140 pb-12 max-sm:basis-full max-sm:pb-0">
            <h1 className="text-display text-balance wrap-anywhere">
              What goes back to {shop.name}?
            </h1>
            <p className="mt-4 mb-7 max-w-[50ch] text-[19px]">
              <span className="pointer-coarse:hidden">
                Drag things into the box, or press them.
              </span>
              <span className="pointer-fine:hidden">
                Press what goes into the box.
              </span>{" "}
              The shop takes them back until {day(until)}.
            </p>
            <ul className="grid max-w-160 grid-cols-[repeat(auto-fill,minmax(min(170px,30%),1fr))] items-start gap-[clamp(10px,1.6vw,16px)]">
              {left.map((item) => {
                const isIn = chosen.some((c) => c.item.id === item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={isIn}
                      draggable={!isIn}
                      onDragStart={(event) => {
                        event.dataTransfer.setData(DRAG_TYPE, item.id);
                        event.dataTransfer.effectAllowed = "move";
                      }}
                      onClick={() => (isIn ? takeOut(item.id) : put(item))}
                      className="block w-full text-left transition-transform duration-350 ease-settle hover:-translate-y-2 focus-visible:-translate-y-2 pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing"
                    >
                      <span
                        className={`block aspect-square overflow-hidden rounded-card bg-white transition-opacity duration-300 ${isIn ? "opacity-40" : ""}`}
                      >
                        {item.image && (
                          <Image
                            src={item.image}
                            alt=""
                            width={400}
                            height={400}
                            draggable={false}
                            className="size-full object-cover"
                          />
                        )}
                      </span>
                      <strong className="mt-3 block leading-[1.3] wrap-anywhere">
                        {nameOf({ ...item, count: 1 })}
                      </strong>
                      {isIn
                        ? "In the box"
                        : `${item.left > 1 ? `${item.left} times ` : ""}${money(item.price, currency)}`}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: pressing a thing does the same */}
          <div
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              const dropped = event.dataTransfer.getData(DRAG_TYPE);
              const item = left.find((i) => i.id === dropped);
              if (item) put(item);
            }}
            className="min-w-0 flex-[1_1_360px] max-sm:basis-full"
          >
            <Box things={chosen} isOver={over} onTakeOut={takeOut} />
          </div>
        </div>
      </section>
      <section
        aria-label="Why, and what you get back"
        className="page-width flex flex-wrap items-start gap-x-16 gap-y-10 pt-16 pb-24"
      >
        <div className="min-w-0 grow-999 basis-140 max-sm:basis-full">
          {!chosen.length && (
            <p className="text-lead">The box is still empty.</p>
          )}
          {chosen.map((one) => (
            <Why
              key={one.item.id}
              chosen={one}
              onChange={(part) => change(one.item.id, part)}
              onPhoto={(photo) => photos.current.set(one.item.id, photo)}
              onError={setError}
            />
          ))}
        </div>
        <aside
          aria-label="What you get back"
          className="flex-[1_1_340px] rounded-sheet bg-fill p-7 max-sm:basis-full max-sm:p-5"
        >
          <dl>
            {chosen.map(({ item, count }) => (
              <div key={item.id} className="flex justify-between gap-4 py-1.5">
                <dt className="min-w-0 wrap-anywhere">
                  {nameOf({ ...item, count })}
                </dt>
                <dd>{money(item.price * count, currency)}</dd>
              </div>
            ))}
            {chosen.length > 0 && (
              <div className="flex justify-between gap-4 py-1.5">
                <dt>
                  {courier ? "The courier, paid by the shop" : "The courier"}
                </dt>
                <dd>{courier ? money(courier, currency) : "You pay"}</dd>
              </div>
            )}
            <div className="mt-2.5 flex items-baseline justify-between gap-4 border-t border-ink/20 pt-3.5 text-[26px] font-extrabold tracking-[-0.02em]">
              <dt>You get back</dt>
              <dd>{money(goods + courier, currency)}</dd>
            </div>
          </dl>
          <p className="mt-2 mb-5">
            You get it the way you paid, once the shop has opened the box.
          </p>
          <Button
            disabled={busy}
            onClick={send}
            className="min-h-14 w-full text-[19px]"
          >
            {busy ? "One moment" : "Pack the box"}
          </Button>
          <p
            role="alert"
            className="mt-3 min-h-6.25 font-semibold text-alert wrap-anywhere"
          >
            {error}
          </p>
        </aside>
      </section>
    </div>
  );
}
