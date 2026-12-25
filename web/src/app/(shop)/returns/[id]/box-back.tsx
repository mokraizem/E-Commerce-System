"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonLook } from "@/components/button";
import { TextArea } from "@/components/text-field";
import { Way } from "@/components/way";
import { money } from "@/lib/market";
import {
  nameOf,
  type OwnReturn,
  type ReturnState,
  reasons,
  sumOf,
} from "@/lib/returns";
import { paintOf } from "@/lib/stalls";
import { useDay } from "@/lib/use-here";
import { askMarket, moveReturn } from "../../orders/actions";
import { TapedBox } from "./tape";

const AWAY = "We can't reach the market right now. Try again soon.";

const stops: Record<ReturnState, number> = {
  packed: 0,
  sent: 1,
  here: 2,
  asked: 2,
  refused: 2,
  done: 3,
};

const heads: Record<ReturnState, string> = {
  packed: "Tape it shut and write this on it",
  sent: "It is on its way back",
  here: "The shop has your box",
  asked: "The market is deciding",
  done: "You got your money back",
  refused: "You get no money back for this",
};

/** One box on its way back to a shop, from the tape to the money. */
export function BoxBack({ box }: { box: OwnReturn }) {
  const { id, shop, state, number, address, currency, items, post, cash } = box;
  const router = useRouter();
  const day = useDay();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [claim, setClaim] = useState("");
  const total = money(sumOf(box), currency);

  async function run(work: () => Promise<{ error?: string }>) {
    setBusy(true);
    const { error } = await work().catch(() => ({ error: AWAY }));
    setBusy(false);
    setError(error ?? "");
    return !error;
  }
  const move = (to: "packed" | "sent") => run(() => moveReturn(id, to));

  const text = {
    packed: address
      ? "Pull the tape across when you give the box to the courier. The number tells the shop that it comes from you."
      : `${shop.name} hasn't written down yet where the box goes. We asked them. You find the address here as soon as they answer.`,
    sent: `We told ${shop.name} to look out for it. You get an email when the box is there.`,
    here: `${shop.name} looks inside. You get your money back after that.`,
    asked:
      box.asked_by === "customer"
        ? "You asked us to decide. We read what you both wrote and send you an email."
        : `${shop.name} doesn't agree with what is in the box. We read what you both wrote and send you an email.`,
    done: box.verdict ?? `${shop.name} opened the box, and all was fine.`,
    refused: box.verdict ?? "",
  }[state];

  const way = cash ? `in cash, from ${shop.name}` : "the way you paid";
  const about = {
    packed: `comes back ${way}, once the shop has the box.`,
    sent: `comes back ${way}, when the shop has opened the box.`,
    here: `comes back ${way}, when the shop has opened the box.`,
    asked: "is what this return is about.",
    done: cash
      ? `is what ${shop.name} gives you back in cash. Write to them to agree how.`
      : `went back the way you paid${box.closed_at ? ` on ${day(box.closed_at)}` : ""}.`,
    refused: "was what this return was about.",
  }[state];

  return (
    <div style={paintOf(shop)}>
      <section
        aria-label="The box"
        className="overflow-hidden bg-(--tint) pt-28 pb-16"
      >
        <div className="page-width flex flex-wrap items-center gap-x-18 gap-y-12">
          <div className="min-w-0 grow-999 basis-115 max-sm:basis-full">
            <h1 className="text-display text-balance wrap-anywhere">
              {state === "done" && cash
                ? "You get your money back"
                : heads[state]}
            </h1>
            <p role="status" className="mt-4 mb-7 max-w-[44ch] text-[19px]">
              {text}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {state === "packed" && (
                <>
                  <Button
                    disabled={busy || !address}
                    onClick={() => move("sent")}
                    className="min-h-14 text-[19px]"
                  >
                    I have sent it
                  </Button>
                  <Button
                    look="quiet"
                    disabled={busy}
                    onClick={async () => {
                      if (await run(() => moveReturn(id, "kept")))
                        router.push(`/account#orders`);
                    }}
                    className="min-h-14 px-6"
                  >
                    Keep it after all
                  </Button>
                </>
              )}
              {state !== "packed" && (
                <Link
                  href={`/messages?with=${shop.handle}`}
                  className={`${buttonLook("solid")} min-h-14 text-[19px]`}
                >
                  Ask {shop.name}
                </Link>
              )}
              {state === "sent" && (
                <Button
                  look="quiet"
                  disabled={busy}
                  onClick={() => move("packed")}
                  className="min-h-14 px-6"
                >
                  I haven't sent it yet
                </Button>
              )}
              {box.can_ask && (
                <Button
                  look="quiet"
                  aria-expanded={asking}
                  onClick={() => setAsking(!asking)}
                  className="min-h-14 px-6"
                >
                  Let the market decide
                </Button>
              )}
            </div>
            {box.can_ask && asking && (
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  run(() => askMarket(id, claim));
                }}
                className="mt-6 max-w-140"
              >
                <TextArea
                  label="What happened? The market reads this."
                  rows={2}
                  maxLength={500}
                  value={claim}
                  onChange={(event) => setClaim(event.target.value)}
                />
                <Button type="submit" disabled={busy} className="mt-3">
                  Ask the market
                </Button>
              </form>
            )}
            <p role="alert" className="font-semibold text-alert not-empty:mt-4">
              {error}
            </p>
          </div>
          <TapedBox
            isShut={state !== "packed"}
            color={shop.dot}
            onShut={
              state === "packed" && address ? () => move("sent") : undefined
            }
          >
            <strong className="block text-[19px]">{shop.name}</strong>
            <span className="block whitespace-pre-line wrap-anywhere">
              {address || "Wait for the address"}
            </span>
            <span className="mt-2.5 block text-[30px] leading-none font-extrabold tracking-[-0.02em]">
              Return {number}
            </span>
          </TapedBox>
        </div>
      </section>
      <section
        aria-label="Where it is"
        className="page-width flex flex-wrap items-start gap-x-18 gap-y-10 pt-14 pb-24"
      >
        <div className="min-w-0 grow-999 basis-140 max-sm:basis-full">
          <h2 className="text-title">The way back</h2>
          <Way
            stops={["With you", "On its way", "At the shop", "Money back"]}
            now={stops[state]}
            tape={shop.dot}
          />
        </div>
        <div className="flex-[1_1_280px]">
          <h2 className="text-title">{total}</h2>
          <p className="mt-2 mb-4">
            {about}
            {post > 0 && ` ${money(post, currency)} of it is for the courier.`}
          </p>
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3.5">
                {item.image && (
                  <Image
                    src={item.image}
                    alt=""
                    width={128}
                    height={128}
                    className="size-16 flex-none rounded-card-inner bg-white object-cover"
                  />
                )}
                <span className="min-w-0 wrap-anywhere">
                  <strong className="block">{nameOf(item)}</strong>
                  {reasons[item.reason]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
