"use client";

import Image from "next/image";
import Link from "next/link";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { Stepper } from "@/components/stepper";
import { type Goods, nameOf, photoPath, stateOf, toNumber } from "@/lib/goods";
import { SIGN } from "@/lib/market";

/** Several quick presses on plus or minus are saved as one change. */
const PAUSE = 600;

const looks = {
  "On sale": "bg-(--shop) text-(--on-shop)",
  "Sold out": "bg-sun text-[#16140a]",
  Hidden: "bg-ink/8 hover:bg-ink/14",
};

type Props = {
  goods: Goods;
  hold: ComponentProps<"li">;
  onChange: (
    change: Partial<Pick<Goods, "price" | "stock" | "hidden">>,
  ) => void;
  onDelete: () => void;
  onStep: (step: -1 | 1) => void;
};

export function ProductRow({ goods, hold, onChange, onDelete, onStep }: Props) {
  const { id, thumbnail, hidden, borrowed } = goods;
  const name = nameOf(goods);
  const state = stateOf(goods);
  const [price, setPrice] = useText(goods.price);
  const [stock, setStock] = useLater(goods.stock, (stock) =>
    onChange({ stock }),
  );

  function savePrice() {
    const wanted = toNumber(price);
    if (!wanted) return setPrice(String(goods.price));
    if (wanted !== goods.price) onChange({ price: wanted });
  }

  const title = (
    <>
      <span
        className={`relative size-19 flex-none overflow-hidden rounded-card-inner bg-(--tint) transition-opacity ${hidden ? "opacity-45" : ""}`}
      >
        {thumbnail && (
          <Image
            src={photoPath(thumbnail)}
            alt=""
            fill
            sizes="76px"
            draggable={false}
            className={goods.cutout ? "object-contain p-1.5" : "object-cover"}
          />
        )}
      </span>
      <span className="wrap-anywhere">
        <span
          className={
            borrowed ? "" : "underline decoration-1 underline-offset-4"
          }
        >
          {name}
        </span>
        {goods.caption && (
          <span className="block font-normal text-muted">{goods.caption}</span>
        )}
      </span>
    </>
  );

  return (
    <li
      {...hold}
      className="group relative grid cursor-grab grid-cols-[minmax(0,1fr)_116px_176px_116px_84px] items-center gap-x-4 border-t border-ink/15 bg-paper px-2 py-3.5 transition-colors select-none hover:bg-ink/4 active:cursor-grabbing max-md:flex max-md:flex-wrap max-md:cursor-auto max-md:gap-x-2 max-md:gap-y-2 max-md:px-0"
    >
      <div className="flex min-w-0 items-center gap-2 font-semibold max-md:basis-full">
        {borrowed ? (
          <span className="flex min-w-0 flex-auto items-center gap-4">
            {title}
          </span>
        ) : (
          <Link
            href={`/vendor/products/${id}`}
            draggable={false}
            className="flex min-w-0 flex-auto items-center gap-4"
          >
            {title}
          </Link>
        )}
        <button
          type="button"
          data-handle
          aria-label={`Move ${name}. Use the up and down arrow keys, or drag.`}
          onKeyDown={(event) => {
            const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
            if (!step) return;
            event.preventDefault();
            onStep(step as -1 | 1);
          }}
          className="grid size-11 flex-none cursor-grab touch-none place-items-center rounded-full opacity-0 transition-opacity group-hover:opacity-100 hover:bg-ink/8 focus-visible:opacity-100 pointer-coarse:opacity-100"
        >
          <span
            aria-hidden="true"
            className="block h-2.5 w-4.5 border-y-2 border-current"
          />
        </button>
      </div>
      <label className="field flex w-27 max-md:w-21 items-center pl-4 text-body [--color-field:var(--color-fill)]">
        {SIGN}
        <input
          aria-label={`Price of ${name}`}
          inputMode="decimal"
          autoComplete="off"
          value={price}
          onChange={(event) =>
            setPrice(event.target.value.replace(/[^\d.,]/g, ""))
          }
          onBlur={savePrice}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          className="h-11 w-full min-w-0 pr-3 pl-0.5"
        />
      </label>
      <Stepper
        label={`${name}, in stock`}
        thing={name}
        value={stock}
        onChange={setStock}
      />
      <button
        type="button"
        aria-label={`${name}: ${state}`}
        aria-pressed={!hidden}
        disabled={borrowed}
        title={
          borrowed
            ? "Another shop wrote this one. Set the stock to 0 to stop selling it."
            : hidden
              ? "Press to put it on sale"
              : "Press to hide it"
        }
        onClick={() => onChange({ hidden: !hidden })}
        className={`min-h-11 min-w-24 rounded-full px-4 font-semibold whitespace-nowrap transition active:scale-97 max-md:ml-auto ${looks[state]}`}
      >
        {state}
      </button>
      <button
        type="button"
        aria-label={`Delete ${name}`}
        onClick={onDelete}
        className="min-h-11 rounded-full font-semibold underline underline-offset-4 hover:bg-ink/8 max-md:hidden"
      >
        Delete
      </button>
    </li>
  );
}

/** Text that follows a saved value until someone writes in it. */
function useText(saved: number) {
  const [text, setText] = useState(String(saved));
  useEffect(() => setText(String(saved)), [saved]);
  return [text, setText] as const;
}

/** Shows a new value at once and saves it after a pause, or when the row goes away. */
function useLater(saved: number, onSave: (value: number) => void) {
  const [value, setValue] = useState(saved);
  const waiting = useRef<{
    timer: ReturnType<typeof setTimeout>;
    go: () => void;
  }>(undefined);
  const save = useRef(onSave);
  save.current = onSave;

  useEffect(() => {
    if (!waiting.current) setValue(saved);
  }, [saved]);
  useEffect(
    () => () => {
      if (!waiting.current) return;
      clearTimeout(waiting.current.timer);
      waiting.current.go();
    },
    [],
  );

  const set = (next: number) => {
    setValue(next);
    clearTimeout(waiting.current?.timer);
    const go = () => {
      waiting.current = undefined;
      save.current(next);
    };
    waiting.current = { timer: setTimeout(go, PAUSE), go };
  };
  return [value, set] as const;
}
