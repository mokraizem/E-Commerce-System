"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { type Delivery, type Goods, nameOf, stateOf } from "@/lib/goods";
import { plural, type Shop } from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { useFlip } from "@/motion/use-flip";
import { changeGoods, deleteGoods, orderGoods, restoreGoods } from "./actions";
import { DeliveryTerms } from "./delivery-terms";
import { EmptyStall } from "./empty-stall";
import { handover } from "./handover";
import { ProductRow } from "./product-row";
import { useRowDrag } from "./use-row-drag";

const AWAY = "We can't reach the market right now. Try again soon.";
const LOW = 3;
const tabs = ["All", "On sale", "Sold out", "Hidden"] as const;

type Tab = (typeof tabs)[number];
type Change = Partial<Pick<Goods, "price" | "stock" | "hidden">>;
type Gone = { id: string; name: string; goods?: Goods; at: number };
type Props = { shop: Shop; saved: Goods[]; delivery: Delivery | null };

const isIn = (tab: Tab, goods: Goods) =>
  tab === "All" || stateOf(goods) === tab;

export function ProductList({ shop, saved, delivery }: Props) {
  const [goods, setGoods] = useState(saved);
  const [tab, setTab] = useState<Tab>("All");
  const [gone, setGone] = useState<Gone>();
  const [error, setError] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const flip = useFlip(list);
  const latest = useRef(goods);
  latest.current = goods;

  // The page asks again after every change. What came back is the truth.
  useEffect(() => setGoods(saved), [saved]);
  useEffect(() => {
    if (handover.deleted) setGone({ ...handover.deleted, at: 0 });
    handover.deleted = undefined;
  }, []);

  const put = (id: string, change: Change) =>
    setGoods((all) => all.map((g) => (g.id === id ? { ...g, ...change } : g)));

  /** Runs a change that already shows, and takes it back when it is refused. */
  async function send(
    work: Promise<{ error?: string }>,
    undo: () => void,
  ): Promise<boolean> {
    const result = await work.catch(() => ({ error: AWAY }));
    setError(result.error ?? "");
    if (result.error) undo();
    return !result.error;
  }

  function change(old: Goods, wanted: Change) {
    put(old.id, wanted);
    send(changeGoods(old.id, wanted), () => put(old.id, old));
  }

  function remove(old: Goods) {
    const at = goods.indexOf(old);
    flip(() => {
      setGoods(goods.filter((g) => g !== old));
      setGone(undefined);
    });
    const putBack = () => setGoods((all) => all.toSpliced(at, 0, old));
    const work = deleteGoods(old.id);
    send(work, putBack).then(async (ok) => {
      if (!ok) return;
      const result = await work;
      const canReturn = result.error === undefined && result.data.can_return;
      setGone({
        id: canReturn ? old.id : "",
        name: nameOf(old),
        goods: old,
        at,
      });
    });
  }

  async function bringBack({ id, goods: old, at }: Gone) {
    setGone(undefined);
    if (old) flip(() => setGoods((all) => all.toSpliced(at, 0, old)));
    await send(restoreGoods(id), () =>
      setGoods((all) => all.filter((g) => g.id !== id)),
    );
  }

  function move(id: string, over: string) {
    const all = latest.current;
    const row = all.find((g) => g.id === id);
    const to = all.findIndex((g) => g.id === over);
    if (!row || to < 0) return;
    const next = all.filter((g) => g !== row);
    next.splice(to, 0, row);
    latest.current = next;
    flip(() => setGoods(next));
  }
  const saveOrder = () => {
    const before = saved;
    send(orderGoods(latest.current.map((g) => g.id)), () => setGoods(before));
  };
  const hold = useRowDrag(move, saveOrder);

  if (!goods.length && !gone)
    return (
      <main>
        <EmptyStall shop={shop} />
      </main>
    );

  const count = (t: Tab) => goods.filter((g) => isIn(t, g)).length;
  const rows = goods.filter((g) => isIn(tab, g));
  const low = goods.filter((g) => !g.hidden && g.stock < LOW);
  const onSale = count("On sale");

  return (
    <main style={paintOf(shop)} className="page-width min-h-svh pt-26 pb-18">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="text-[clamp(44px,5.6vw,76px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
          {plural(onSale, "thing")} on sale
        </h1>
        <Link
          href="/vendor/products/new"
          className="inline-flex min-h-14 items-center rounded-full bg-ink px-7.5 text-[19px] font-semibold text-paper transition hover:bg-ink/85 active:scale-97"
        >
          Add a product
        </Link>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields */}
      <div
        role="group"
        aria-label="Show"
        className="my-7 flex flex-wrap gap-1.5"
      >
        {tabs.map((t) => (
          <Chip
            key={t}
            row="tab"
            pressed={t === tab}
            onPress={() => flip(() => setTab(t))}
          >
            {t}, {count(t)}
          </Chip>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-(--columns) gap-x-4 px-2 pb-2.5 font-semibold text-muted [--columns:minmax(0,1fr)_116px_176px_116px_84px] max-md:hidden"
      >
        <span>Drag to change the order in your shop</span>
        <span>Price</span>
        <span>In stock</span>
        <span>On sale</span>
      </div>
      <ul ref={list} aria-label="Your products">
        {rows.map((g, i) => (
          <ProductRow
            key={g.id}
            goods={g}
            hold={hold(g.id)}
            onChange={(wanted) => change(g, wanted)}
            onDelete={() => remove(g)}
            onStep={(step) => {
              const over = rows[i + step];
              if (!over) return;
              move(g.id, over.id);
              saveOrder();
            }}
          />
        ))}
      </ul>
      {!rows.length && <p className="py-6">Nothing here right now.</p>}
      <p role="alert" className="mt-3 font-semibold text-alert">
        {error}
      </p>
      <div role="status" className="flex min-h-15 flex-wrap items-center gap-3">
        {gone ? (
          <>
            <span>{gone.name} is deleted.</span>
            {gone.id && (
              <Button look="quiet" onClick={() => bringBack(gone)}>
                Bring it back
              </Button>
            )}
          </>
        ) : (
          low.length > 0 && (
            <span>
              Running low:{" "}
              {low.map((g) => `${nameOf(g)} (${g.stock})`).join(", ")}
            </span>
          )
        )}
      </div>
      <DeliveryTerms delivery={delivery} />
    </main>
  );
}
