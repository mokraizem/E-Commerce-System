"use client";

import { LayoutGroup } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  headlineOf,
  type ShopOrder,
  type Stage,
  stages,
  waitsForCash,
} from "@/lib/orders";
import { moveOrder, settleCash } from "./actions";
import { CashTin } from "./cash-tin";
import { OrderCard, type Place } from "./order-card";

const AWAY = "We can't reach the market right now. Try again soon.";

const columns: Record<Stage, { name: string; look: string }> = {
  waiting: { name: "To pack", look: "bg-sun text-[#16140a]" },
  packed: { name: "Packed", look: "bg-[light-dark(#dbe4f8,#27457f)]" },
  sent: { name: "With the courier", look: "bg-fill" },
};

const newsOf = ({ number }: ShopOrder, to: Stage) =>
  ({
    waiting: `Order ${number} is back to be packed.`,
    packed: `Order ${number} is packed.`,
    sent: `Order ${number} is with the courier. The customer got an email.`,
  })[to];

type Props = {
  saved: ShopOrder[];
  /** What the shop got in cash this month. */
  cash: number;
};

/** Every open order, in the column of what happens to it next. */
export function Board({ saved, cash }: Props) {
  const router = useRouter();
  const [orders, setOrders] = useState(saved);
  const [tin, setTin] = useState(cash);
  /** An order whose money can go in the tin is being dragged. */
  const [isCarrying, setCarrying] = useState(false);
  const [over, setOver] = useState<Place>();
  const [open, setOpen] = useState("");
  const [news, setNews] = useState({ text: "", isError: false });
  const busy = useRef(new Set<string>());
  const pressed = useRef("");
  const line = useRef<HTMLParagraphElement>(null);

  // The page asks again after every move. What came back is the truth.
  useEffect(() => {
    setOrders(saved);
    setTin(cash);
  }, [saved, cash]);
  useEffect(() => {
    // Orders come in while the vendor looks at something else.
    const look = () =>
      document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [router]);

  // A card is made anew in its next column, so the keyboard follows it there.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it moves with the orders
  useEffect(() => {
    if (!pressed.current) return;
    const card = document.getElementById(pressed.current);
    // An order that is over has no card anymore. The line above says what happened.
    (card ? card.querySelector("button") : line.current)?.focus({
      preventScroll: true,
    });
    pressed.current = "";
  }, [orders]);

  const put = (id: string, stage: Stage) =>
    setOrders((all) => all.map((o) => (o.id === id ? { ...o, stage } : o)));

  /** The shop has the money, or its things back. Either way the order is over. */
  async function settle(order: ShopOrder, got: boolean) {
    const { id, number, total } = order;
    if (busy.current.has(id)) return;
    busy.current.add(id);
    setOrders((all) => all.filter((o) => o.id !== id));
    if (got) setTin((sum) => sum + total);
    const { error } = await settleCash(id, got).catch(() => ({ error: AWAY }));
    busy.current.delete(id);
    if (error) {
      setOrders((all) => [...all, order]);
      if (got) setTin((sum) => sum - total);
    }
    const done = got
      ? `Order ${number} is paid. Our commission on it is on your Payments page.`
      : `Order ${number} is cancelled. Its things are for sale again, and you owe nothing for it.`;
    setNews({ text: error ?? done, isError: Boolean(error) });
  }

  async function move(order: ShopOrder, to: Place) {
    const { id, stage } = order;
    if (to === "tin") {
      if (waitsForCash(order)) return settle(order, true);
      return setNews({
        text: order.cash
          ? `Hand order ${order.number} to the courier first.`
          : `Order ${order.number} was paid by card.`,
        isError: true,
      });
    }
    if (stage === to || busy.current.has(id)) return;
    if (stage === "sent") {
      return setNews({
        text: `Order ${order.number} already left your shop.`,
        isError: true,
      });
    }
    busy.current.add(id);
    put(id, to);
    const { error } = await moveOrder(id, to).catch(() => ({ error: AWAY }));
    busy.current.delete(id);
    if (error) put(id, stage);
    setNews({ text: error ?? newsOf(order, to), isError: Boolean(error) });
  }

  const hasCash = tin > 0 || orders.some((o) => o.cash);
  return (
    <main className="page-width pt-26 pb-22">
      <h1 className="text-display text-balance">{headlineOf(orders)}</h1>
      <p className="mt-3 max-w-[56ch] text-[19px]">
        {orders.length ? (
          <>
            <span className="pointer-coarse:hidden">
              Drag an order along as you work on it, or press its button.
              Double-click one to see the address.
            </span>
            <span className="pointer-fine:hidden">
              Press the button on an order as you work on it, and it moves
              along.
            </span>
          </>
        ) : (
          "When someone buys from you, it shows up here and you get an email."
        )}
        {orders.some(waitsForCash) && (
          <span className="pointer-coarse:hidden">
            {" "}
            Drop one in the cash tin when you have its money.
          </span>
        )}
      </p>
      <p
        ref={line}
        role="status"
        tabIndex={-1}
        className={`mt-2 mb-4 min-h-6.25 font-semibold outline-none ${news.isError ? "text-alert" : ""}`}
      >
        {news.text}
      </p>
      <LayoutGroup>
        <div className="flex flex-wrap gap-4">
          {stages.map((stage, i) => {
            const { name, look } = columns[stage];
            const here = orders.filter((o) => o.stage === stage);
            return (
              <section
                key={stage}
                aria-label={name}
                data-stage={stage}
                data-over={over === stage}
                className={`min-w-0 flex-[1_1_300px] rounded-[32px] p-3 outline-3 outline-transparent transition-[outline-color] data-[over=true]:outline-focus sm:min-h-85 ${look}`}
              >
                <h2 className="mx-3 mt-2 mb-4 flex justify-between text-2xl leading-[1.2] font-bold tracking-[-0.01em]">
                  {name}
                  {here.length > 0 && <span>{here.length}</span>}
                </h2>
                {here.length ? (
                  <ul className="flex flex-col gap-2">
                    {here.map((order) => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        next={stages[i + 1]}
                        isOpen={open === order.id}
                        onOpen={() =>
                          setOpen(open === order.id ? "" : order.id)
                        }
                        onOver={setOver}
                        onCarry={setCarrying}
                        onMove={(to) => move(order, to)}
                        onPress={(to) => {
                          pressed.current = order.id;
                          move(order, to);
                        }}
                        onSettle={(got) => {
                          pressed.current = order.id;
                          settle(order, got);
                        }}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="mx-3 my-2">Nothing here</p>
                )}
              </section>
            );
          })}
        </div>
      </LayoutGroup>
      {hasCash && (
        <CashTin sum={tin} isOver={over === "tin"} isWanted={isCarrying} />
      )}
    </main>
  );
}
