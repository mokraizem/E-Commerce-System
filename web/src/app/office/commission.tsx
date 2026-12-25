"use client";

import * as m from "motion/react-m";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Result } from "@/app/actions";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { dollars } from "@/lib/market";
import { type Category, MOST } from "@/lib/office-types";
import {
  addCategory,
  changeCategory,
  setCategoryRate,
  setUsualRate,
} from "./actions";
import { PANEL, Problem, Section, StateButton, useChange } from "./parts";

const SALE = 50;

type Props = { usual: number; categories: Category[] };

export function Commission({ usual, categories }: Props) {
  const [now, setNow] = useState(usual);
  const cut = (SALE * now) / 100;
  return (
    <Section id="commission" title="Commission and categories">
      <div className="scheme-light mb-10 rounded-card bg-sun p-6 text-ink [--color-field:#ffffff]">
        <h3 className="text-lead font-bold">What the market keeps of a sale</h3>
        <RateSlider
          label="The usual commission"
          value={usual}
          onMove={setNow}
          onSave={setUsualRate}
        >
          {(rate) => (
            <output className="w-26 text-right text-title tabular-nums">
              {rate}%
            </output>
          )}
        </RateSlider>
        <p>
          On a ${SALE} sale the market keeps {dollars(cut)} and the shop gets{" "}
          {dollars(SALE - cut)}. Orders that were already placed keep their old
          rate.
        </p>
      </div>
      <Categories usual={usual} saved={categories} />
      <NewCategory />
    </Section>
  );
}

type SliderProps = {
  label: string;
  value: number;
  onMove?: (rate: number) => void;
  onSave: (rate: number) => Promise<Result>;
  /** What stands behind the slider. */
  children: (rate: number) => ReactNode;
};

/** Saves when it stands still for a moment. */
function RateSlider({ label, value, onMove, onSave, children }: SliderProps) {
  const [rate, setRate] = useState(value);
  const [saved, setSaved] = useState(value);
  const { error, run } = useChange();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (saved !== value) {
    setSaved(value);
    setRate(value);
  }

  return (
    <div className="min-w-0 grow">
      <div className="flex items-center gap-4">
        <input
          type="range"
          min={0}
          max={MOST}
          value={rate}
          aria-label={label}
          aria-valuetext={`${rate}%`}
          onChange={(event) => {
            const next = Number(event.target.value);
            setRate(next);
            onMove?.(next);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => run(() => onSave(next)), 500);
          }}
          style={{ "--fill": `${(rate / MOST) * 100}%` } as CSSProperties}
          className="min-w-0 grow"
        />
        {children(rate)}
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}

function Categories({ usual, saved }: { usual: number; saved: Category[] }) {
  // Only the order is kept here. The rest always comes from the backend.
  const [order, setOrder] = useState(() => saved.map((c) => c.id));
  const [seen, setSeen] = useState(saved);
  const [dragged, setDragged] = useState("");
  // An answer to an earlier change can come in the middle of a drag. It waits until the drop.
  if (seen !== saved && !dragged) {
    setSeen(saved);
    setOrder(saved.map((c) => c.id));
  }
  const { error, run } = useChange();
  const rows = order.flatMap((id) => saved.find((c) => c.id === id) ?? []);

  const moveTo = (id: string, place: number) => {
    const rest = order.filter((other) => other !== id);
    setOrder(rest.toSpliced(place, 0, id));
  };
  const save = (id: string, place: number) =>
    run(() => changeCategory(id, { place }));

  return (
    <>
      <p className="mb-4 max-w-[60ch]">
        Customers see the categories in this order. Drag one to another place. A
        category without a rate of its own pays the usual {usual}%.
      </p>
      <ol
        aria-label="Categories"
        onDragOver={(event) => {
          if (!dragged) return;
          event.preventDefault();
          // Where the rows belong, not where they are while they glide.
          const list = event.currentTarget;
          const y = event.clientY - list.getBoundingClientRect().top;
          const place = [...list.children].findIndex(
            (row) =>
              row instanceof HTMLElement &&
              y < row.offsetTop - list.offsetTop + row.offsetHeight,
          );
          if (place >= 0 && order[place] !== dragged) moveTo(dragged, place);
        }}
        onDrop={(event) => event.preventDefault()}
        className="border-t-2 border-ink [--color-field:light-dark(#d5dadd,#1f3b41)]"
      >
        {rows.map((category, place) => (
          <m.li
            key={category.id}
            layout="position"
            transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
            aria-label={category.name}
            className={`border-b border-ink/15 ${dragged === category.id ? "bg-fill" : ""}`}
          >
            <CategoryRow
              category={category}
              usual={usual}
              onDragStart={() => setDragged(category.id)}
              onDragEnd={() => {
                setDragged("");
                setSeen(saved);
                if (saved[place]?.id !== category.id) save(category.id, place);
              }}
              onUp={
                place > 0
                  ? () => {
                      moveTo(category.id, place - 1);
                      save(category.id, place - 1);
                    }
                  : undefined
              }
              onDown={
                place < rows.length - 1
                  ? () => {
                      moveTo(category.id, place + 1);
                      save(category.id, place + 1);
                    }
                  : undefined
              }
            />
          </m.li>
        ))}
      </ol>
      <Problem>{error}</Problem>
    </>
  );
}

type RowProps = {
  category: Category;
  usual: number;
  onDragStart: () => void;
  onDragEnd: () => void;
  onUp?: () => void;
  onDown?: () => void;
};

function CategoryRow({
  category,
  usual,
  onDragStart,
  onDragEnd,
  onUp,
  onDown,
}: RowProps) {
  const { id, name, shown, rate } = category;
  const [renaming, setRenaming] = useState(false);
  const { error, busy, run } = useChange();
  const arrow =
    "grid size-11 place-items-center rounded-full font-bold transition hover:bg-ink/9 disabled:opacity-25";

  return (
    <div className="py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="flex">
          <button
            type="button"
            aria-label={`Move ${name} up`}
            disabled={!onUp}
            onClick={onUp}
            className={arrow}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${name} down`}
            disabled={!onDown}
            onClick={onDown}
            className={arrow}
          >
            ↓
          </button>
        </div>
        {renaming ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const text = String(
                new FormData(event.currentTarget).get("name"),
              );
              run(
                () => changeCategory(id, { name: text }),
                () => setRenaming(false),
              );
            }}
            className="flex min-w-0 grow items-end gap-2 [--color-field:var(--color-fill)]"
          >
            <TextField
              label="New name"
              name="name"
              defaultValue={name}
              maxLength={40}
              autoFocus
              onKeyDown={(event) =>
                event.key === "Escape" && setRenaming(false)
              }
              className="min-w-0 grow"
            />
            <Button type="submit" disabled={busy} className="min-h-14">
              Save
            </Button>
          </form>
        ) : (
          <button
            type="button"
            draggable
            title="Drag to move, press to rename"
            aria-label={`Rename ${name}`}
            onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", name);
              event.dataTransfer.effectAllowed = "move";
              setTimeout(onDragStart);
            }}
            onDragEnd={onDragEnd}
            onClick={() => setRenaming(true)}
            className="min-h-11 w-44 cursor-grab truncate rounded-full text-left text-lead font-bold decoration-2 underline-offset-4 hover:underline max-sm:w-0 max-sm:grow"
          >
            {name}
          </button>
        )}
        <div className="flex min-w-0 grow basis-80 items-center max-sm:order-last max-sm:basis-full">
          <RateSlider
            label={`Commission on ${name}`}
            value={rate ?? usual}
            onSave={(value) => setCategoryRate({ id, name }, value)}
          >
            {(now) => (
              <span className="flex w-42 items-center justify-end gap-2">
                {rate === undefined ? (
                  <span className="text-small text-muted">Usual rate</span>
                ) : (
                  <Button
                    look="quiet"
                    aria-label={`Use the usual rate for ${name}`}
                    disabled={busy}
                    onClick={() => run(() => setCategoryRate({ id, name }))}
                    className="px-3.5 text-small"
                  >
                    Use usual
                  </Button>
                )}
                <output className="w-12 text-right font-bold tabular-nums">
                  {now}%
                </output>
              </span>
            )}
          </RateSlider>
        </div>
        <StateButton
          stopped={!shown}
          disabled={busy}
          label={
            shown
              ? `Customers see ${name}. Hide it`
              : `${name} is hidden. Show it`
          }
          onPress={() => run(() => changeCategory(id, { shown: !shown }))}
        >
          {shown ? "Shown" : "Hidden"}
        </StateButton>
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}

function NewCategory() {
  const { error, busy, run } = useChange();
  return (
    <form
      aria-label="New category"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        run(
          () => addCategory(new FormData(form)),
          () => form.reset(),
        );
      }}
      className={`${PANEL} mt-6 max-w-140`}
    >
      <div className="flex items-end gap-2">
        <TextField
          label="Add a category"
          name="name"
          maxLength={40}
          placeholder="Garden"
          className="min-w-0 grow"
        />
        <Button type="submit" disabled={busy} className="min-h-14">
          Add
        </Button>
      </div>
      <Problem>{error}</Problem>
    </form>
  );
}
