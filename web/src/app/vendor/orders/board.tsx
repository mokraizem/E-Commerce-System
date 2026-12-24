"use client";

import { LayoutGroup } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { headlineOf, type ShopOrder, type Stage, stages } from "@/lib/orders";
import { moveOrder } from "./actions";
import { OrderCard } from "./order-card";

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

/** Every open order, in the column of what happens to it next. */
export function Board({ saved }: { saved: ShopOrder[] }) {
  const router = useRouter();
  const [orders, setOrders] = useState(saved);
  const [over, setOver] = useState<Stage>();
  const [open, setOpen] = useState("");
  const [news, setNews] = useState({ text: "", isError: false });
  const busy = useRef(new Set<string>());
  const pressed = useRef("");

  // The page asks again after every move. What came back is the truth.
  useEffect(() => setOrders(saved), [saved]);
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
    document
      .getElementById(pressed.current)
      ?.querySelector("button")
      ?.focus({ preventScroll: true });
    pressed.current = "";
  }, [orders]);

  const put = (id: string, stage: Stage) =>
    setOrders((all) => all.map((o) => (o.id === id ? { ...o, stage } : o)));

  async function move(order: ShopOrder, to: Stage) {
    const { id, stage } = order;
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
      </p>
      <p
        role="status"
        className={`mt-2 mb-4 min-h-6.25 font-semibold ${news.isError ? "text-alert" : ""}`}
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
                        onMove={(to) => move(order, to)}
                        onPress={(to) => {
                          pressed.current = order.id;
                          move(order, to);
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
    </main>
  );
}
