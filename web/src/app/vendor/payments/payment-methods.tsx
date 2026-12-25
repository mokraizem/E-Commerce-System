"use client";

import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { type Method, methods as names } from "@/lib/market";
import type { ShopMethod } from "@/lib/own-shop";
import { saveMethods } from "./actions";

const AWAY = "We can't reach the market right now. Try again soon.";

const about: Record<Method, string> = {
  card: "Commission is kept back from each payment.",
  paypal:
    "Goes to your own PayPal business account. Commission is kept back from each payment.",
  cash: "The customer pays at the door. You send our commission yourself.",
};

const isOn = ({ on, works }: ShopMethod) => on && works;

function noteOf(methods: ShopMethod[]) {
  if (!methods.some((method) => method.works))
    return "The market isn't connected to a payment company yet, so nobody can buy for now.";
  const on = methods
    .filter(isOn)
    .map(({ id }) => (id === "paypal" ? names[id] : names[id].toLowerCase()));
  if (!on.length)
    return "Turn on at least one. Until then, nobody can buy from you.";
  const list = new Intl.ListFormat("en", { type: "disjunction" }).format(on);
  return `At checkout, people buying from you can choose ${list}. Press a method to turn it on or off.`;
}

/** The ways to pay that this shop takes. A press saves it. */
export function PaymentMethods({
  saved,
  isAlone,
}: {
  saved: ShopMethod[];
  /** Nothing else is on the page. */
  isAlone?: boolean;
}) {
  const Title = isAlone ? "h1" : "h2";
  const [methods, setMethods] = useState(saved);
  const [error, setError] = useState("");
  const latest = useRef(saved);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    latest.current = saved;
    setMethods(saved);
  }, [saved]);

  function show(next: ShopMethod[]) {
    latest.current = next;
    setMethods(next);
  }

  function flip(id: Method) {
    const put = (all: ShopMethod[]) =>
      all.map((method) =>
        method.id === id ? { ...method, on: !method.on } : method,
      );
    show(put(latest.current));
    // One after the other, so the last press is also what is saved last.
    queue.current = queue.current.then(async () => {
      const on = latest.current.filter((method) => method.on);
      const { error } = await saveMethods(on.map((method) => method.id)).catch(
        () => ({ error: AWAY }),
      );
      setError(error ?? "");
      if (error) show(put(latest.current));
    });
  }

  return (
    <section aria-labelledby="ways">
      <Title
        id="ways"
        className={
          isAlone ? "max-w-[14ch] text-display text-balance" : "text-title"
        }
      >
        How customers pay you
      </Title>
      <p role="status" className="mt-3 max-w-[60ch] text-[19px]">
        {noteOf(methods)}
      </p>
      <p role="alert" className="mt-2 mb-4 min-h-6.25 font-semibold text-alert">
        {error}
      </p>
      <div className="flex flex-wrap gap-3">
        {methods.map((method) => (
          <Switch
            key={method.id}
            method={method}
            onPress={() => flip(method.id)}
          />
        ))}
      </div>
    </section>
  );
}

function Switch({
  method,
  onPress,
}: {
  method: ShopMethod;
  onPress: () => void;
}) {
  const { id, works, test } = method;
  const on = isOn(method);
  return (
    <button
      type="button"
      aria-label={names[id]}
      aria-describedby={`${id}-about`}
      aria-pressed={on}
      disabled={!works}
      onClick={onPress}
      className="group flex flex-[1_1_280px] flex-col gap-3 rounded-[32px] bg-fill p-6 text-left transition duration-300 enabled:hover:-translate-y-1 enabled:active:scale-98 aria-pressed:bg-[#1f46a3] aria-pressed:text-white"
    >
      <span className="flex w-full items-center justify-between gap-3">
        <strong className="text-2xl tracking-[-0.01em]">{names[id]}</strong>
        {works && (
          <span
            aria-hidden="true"
            className="flex h-9 w-16 flex-none rounded-full bg-[light-dark(#8a9297,#7d9296)] p-1 transition-colors group-aria-pressed:justify-end group-aria-pressed:bg-[#7fa4f5]"
          >
            <m.span
              layout
              transition={{ type: "spring", bounce: 0.35, duration: 0.45 }}
              className="size-7 rounded-full bg-white"
            />
          </span>
        )}
      </span>
      <span id={`${id}-about`}>
        {about[id]}
        {test && " For now it is a test, and no money moves."}
        {!works && (
          <strong className="mt-2 block font-semibold">
            The market can't take this yet.
          </strong>
        )}
      </span>
    </button>
  );
}
