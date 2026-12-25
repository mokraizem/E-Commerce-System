"use client";

import * as m from "motion/react-m";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { browse } from "@/app/actions";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { ProductCard } from "@/components/product-card";
import { countOf, useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import {
  type Category,
  type Filter,
  type Found,
  money,
  plural,
  type Shop,
  sorts,
} from "@/lib/market";
import { useFlip } from "@/motion/use-flip";

const STEP = 10; // shekels
const PAUSE = 180; // ms after the slider's last move

type Props = {
  /** The page it is on, whose address keeps the filters. */
  path: string;
  /** How many products arrive at a time. */
  step: number;
  first: Filter;
  found: Found;
  categories: Category[];
  shops: Shop[];
  highest: number;
};

export function Browse({
  path,
  step,
  first,
  found,
  categories,
  shops,
  highest,
}: Props) {
  const [filter, setFilter] = useState(first);
  const [{ products, count }, setFound] = useState(found);
  const [failed, setFailed] = useState(false);
  const { items, add } = useBag();
  const canShop = useCanShop();
  const grid = useRef<HTMLUListElement>(null);
  const flip = useFlip(grid);
  const latest = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Only the answer to the last change counts. */
  async function load(next: Filter, offset = 0) {
    const turn = ++latest.current;
    const answer = await browse(next, offset, step).catch(() => undefined);
    if (turn !== latest.current) return;
    setFailed(!answer);
    if (!answer) return;
    flip(() =>
      setFound((now) =>
        offset
          ? { ...answer, products: [...now.products, ...answer.products] }
          : answer,
      ),
    );
  }

  function change(part: Partial<Filter>, pause = 0) {
    const next = { ...filter, ...part };
    setFilter(next);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // The address can be shared, and coming back shows the same products.
      history.replaceState(null, "", `${path}${asQuery(next)}`);
      load(next);
    }, pause);
  }

  const limit = Math.max(STEP, Math.ceil(highest / STEP) * STEP);
  const lowest = Math.min(2 * STEP, limit - STEP);
  const max = Math.min(filter.max ?? limit, limit);
  const shop = shops.find((s) => s.handle === filter.shop);
  const category = categories.find((c) => c.handle === filter.category);
  const Title = path === "/" ? "h2" : "h1";

  return (
    <>
      <Title
        className={`${path === "/" ? "text-title" : "text-display"} text-balance wrap-anywhere`}
      >
        {shop?.name ?? category?.name ?? "All products"}
      </Title>
      <div className="mt-7 mb-8 flex flex-col gap-3">
        <Row label="Category">
          <Chip
            row="category"
            pressed={!category}
            onPress={() => change({ category: undefined })}
          >
            Everything
          </Chip>
          {categories.map(({ handle, name }) => (
            <Chip
              key={handle}
              row="category"
              pressed={handle === filter.category}
              onPress={() => change({ category: handle })}
            >
              {name}
            </Chip>
          ))}
        </Row>
        <Row label="Shop">
          <Chip
            row="shop"
            pressed={!shop}
            onPress={() => change({ shop: undefined })}
          >
            Every shop
          </Chip>
          {shops.map((s) => (
            <Chip
              key={s.id}
              row="shop"
              shop={s}
              pressed={s.handle === filter.shop}
              onPress={() => change({ shop: s.handle })}
            >
              {s.name}
            </Chip>
          ))}
        </Row>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2 [--color-field:var(--color-fill)]">
          <label className="flex max-w-105 flex-[1_1_300px] items-center gap-3">
            <span className="min-w-24 whitespace-nowrap tabular-nums">
              {max < limit ? `Up to ${money(max)}` : "Any price"}
            </span>
            <input
              type="range"
              aria-label="Highest price"
              aria-valuetext={max < limit ? money(max) : "Any price"}
              min={lowest}
              max={limit}
              step={STEP}
              value={max}
              style={
                {
                  "--fill": `${((max - lowest) / Math.max(1, limit - lowest)) * 100}%`,
                } as object
              }
              onChange={({ target }) => {
                const next = Number(target.value);
                change({ max: next < limit ? next : undefined }, PAUSE);
              }}
              className="min-w-0 flex-1"
            />
          </label>
          <label className="flex items-center gap-2.5">
            Sort by
            <select
              value={filter.sort}
              onChange={({ target }) =>
                change({ sort: target.value as Filter["sort"] })
              }
            >
              {Object.entries(sorts).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p role="status">
            <m.span
              key={count}
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="inline-block"
            >
              {plural(count, "product")}.
            </m.span>{" "}
            {canShop && (
              <span className="pointer-coarse:hidden">
                Drag one onto the bag to add it.
              </span>
            )}
          </p>
        </div>
      </div>
      {failed && (
        <p role="alert" className="mb-8 text-alert">
          The market didn't answer. Check your connection and try again.
        </p>
      )}
      <ul
        ref={grid}
        aria-label="Products"
        className="relative grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-x-6 gap-y-10"
      >
        {products.map((p) => (
          <ProductCard
            // The same product stays the same card when another shop's offer takes its place.
            key={p.handle}
            product={p}
            inBag={countOf(items, p.id)}
            onAdd={() => add(p)}
          />
        ))}
      </ul>
      {!products.length && (
        <div className="flex flex-wrap items-center gap-4 text-lead">
          <p>Nothing matches all of that.</p>
          <Button
            look="quiet"
            onClick={() =>
              change({ category: undefined, shop: undefined, max: undefined })
            }
          >
            Clear the filters
          </Button>
        </div>
      )}
      {products.length < count && (
        <div className="mt-12 text-center">
          <Button onClick={() => load(filter, products.length)}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}

/** Wraps on a wide screen and scrolls sideways on a phone. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a flex row in every browser
    <div
      role="group"
      aria-label={label}
      className="-mx-(--page-margin) flex scrollbar-none gap-1.5 overflow-x-auto px-(--page-margin) py-1 sm:flex-wrap"
    >
      {children}
    </div>
  );
}

function asQuery({ category, shop, max, sort }: Filter) {
  const query = new URLSearchParams({
    ...(category && { category }),
    ...(shop && { shop }),
    ...(max && { max: String(max) }),
    ...(sort !== "mix" && { sort }),
  }).toString();
  return query && `?${query}`;
}
