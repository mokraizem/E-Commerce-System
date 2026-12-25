"use client";

import Image from "next/image";
import { useState } from "react";
import { inWords, money } from "@/lib/market";
import { type ShopReturn, sumOf } from "@/lib/returns";
import { useDay } from "@/lib/use-here";
import { disputeBox, receiveBox, settleBox } from "./actions";
import { OpenBox } from "./open-box";

const AWAY = "We can't reach the market right now. Try again soon.";

type Props = {
  boxes: ShopReturn[];
  /** The colour of the tape. */
  tape: string;
};

/** The boxes that customers send back, on a shelf, and the open one under it. */
export function Returns({ boxes, tape }: Props) {
  const day = useDay();
  const [open, setOpen] = useState(
    () => (boxes.find((b) => b.state === "here") ?? boxes[0])?.id,
  );
  const [news, setNews] = useState({ text: "", isError: false });
  const [busy, setBusy] = useState(false);
  const shown = boxes.find((b) => b.id === open) ?? boxes[0];

  async function run(work: () => Promise<{ error?: string }>, text: string) {
    setBusy(true);
    const { error } = await work().catch(() => ({ error: AWAY }));
    setBusy(false);
    setNews({ text: error ?? text, isError: !!error });
    return !error;
  }

  const stateOf = ({ state, sent_at }: ShopReturn) =>
    state === "here"
      ? "Here, open it"
      : state === "asked"
        ? "The market decides"
        : sent_at
          ? `Sent on ${day(sent_at)}`
          : "Not sent yet";

  return (
    <>
      <section aria-label="Boxes">
        <div className="page-width">
          <h1 className="text-display text-balance">{headlineOf(boxes)}</h1>
          <p
            role="status"
            className={`mt-3.5 mb-5 min-h-7 max-w-[56ch] text-[19px] ${news.isError ? "font-semibold text-alert" : ""}`}
          >
            {news.text ||
              (boxes.some((b) => b.state === "here")
                ? "Take out what came back and put it where it belongs."
                : boxes.length
                  ? "Press a box to see what is in it."
                  : "When a customer sends something back, the box shows up here and you get an email.")}
          </p>
          <ul className="flex min-h-54 items-end gap-x-7 gap-y-6 max-md:-mx-(--page-margin) max-md:overflow-x-auto max-md:px-(--page-margin) max-md:[scrollbar-width:none] md:flex-wrap">
            {boxes.map((box) => {
              const isOpen = box === shown;
              const isUnpacked = isOpen && box.state === "here";
              return (
                <li
                  key={box.id}
                  className="flex-[0_1_250px] max-md:flex-[0_0_232px]"
                >
                  <button
                    type="button"
                    aria-pressed={isOpen}
                    onClick={() => {
                      setOpen(box.id);
                      setNews({ text: "", isError: false });
                    }}
                    className="block w-full text-left text-[#1b1207] transition-transform duration-350 ease-settle hover:-translate-y-2 focus-visible:-translate-y-2"
                  >
                    <span
                      className={`flex items-end justify-center overflow-hidden transition-[height] duration-350 ease-settle ${isOpen ? "h-23" : "h-0"}`}
                    >
                      {box.items
                        .slice(0, 2)
                        .map(
                          (item) =>
                            item.image && (
                              <Image
                                key={item.id}
                                src={item.image}
                                alt=""
                                width={184}
                                height={184}
                                draggable={false}
                                className="mx-0.75 -mb-2 size-23 rounded-t-[14px] bg-white object-cover"
                              />
                            ),
                        )}
                    </span>
                    <span
                      className={`relative block min-h-31 rounded-t-sm rounded-b-xl border-t-10 border-[#e0b685] px-4.5 py-4 transition-colors duration-300 ${isOpen ? "bg-[#cf9f6b]" : "bg-[#c9b08f]"}`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ background: tape }}
                        className={`absolute -top-2.5 right-5.5 bottom-0 w-6.5 transition-opacity duration-300 ${isUnpacked ? "opacity-0" : ""}`}
                      />
                      <strong className="block pr-11 text-lead leading-[1.2] wrap-anywhere">
                        {box.who}
                      </strong>
                      <span className="mt-1 block pr-11 leading-[1.35]">
                        {stateOf(box)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div
          aria-hidden="true"
          className="h-3 bg-[light-dark(#8d867a,#15252a)]"
        />
      </section>
      {shown && (
        <div className="bg-paper">
          <OpenBox
            key={shown.id}
            box={shown}
            busy={busy}
            onReceive={() => run(() => receiveBox(shown.id), "")}
            onSettle={(places) =>
              run(
                () => settleBox(shown.id, places),
                `${firstName(shown)} gets ${money(sumOf(shown), shown.currency)} back.`,
              )
            }
            onDispute={(text) =>
              run(
                () => disputeBox(shown.id, text),
                shown.state === "asked"
                  ? "The market has your answer."
                  : `The market looks at the box from ${firstName(shown)} and writes to both of you.`,
              )
            }
          />
        </div>
      )}
    </>
  );
}

export const firstName = ({ who }: ShopReturn) => who.split(" ")[0] ?? who;

function headlineOf(boxes: ShopReturn[]) {
  const here = boxes.filter((b) => b.state === "here").length;
  const coming = boxes.filter(
    (b) => b.state === "packed" || b.state === "sent",
  ).length;
  const be = (count: number) => (count === 1 ? "is" : "are");
  const some = (count: number) =>
    `${inWords(count)} ${count === 1 ? "box" : "boxes"} ${be(count)}`;
  if (here)
    return `${some(here)} here${coming ? `, ${inWords(coming).toLowerCase()} ${be(coming)} on the way` : ""}`;
  if (coming) return `${some(coming)} coming back`;
  return boxes.length ? "The market is deciding" : "Nothing is coming back";
}
