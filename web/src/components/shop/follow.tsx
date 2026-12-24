"use client";

import * as m from "motion/react-m";
import { useOptimistic, useState, useTransition } from "react";
import { followShop } from "@/app/actions";
import { useSignInWindow } from "@/lib/sign-in-window";

type Props = { shop: string; following: boolean; signedIn: boolean };

/** Followed shops come first when browsing. */
export function Follow({ shop, following, signedIn }: Props) {
  const [on, setOn] = useOptimistic(following);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const openSignIn = useSignInWindow((w) => w.open);

  function press() {
    if (!signedIn) return openSignIn();
    start(async () => {
      setOn(!on);
      const result = await followShop(shop, !on);
      setError(result?.error ?? "");
    });
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        onClick={press}
        className="min-h-12 overflow-hidden rounded-full bg-(--on-shop) px-6 font-semibold text-(--shop) transition hover:opacity-85 active:scale-97"
      >
        <m.span
          key={String(on)}
          initial={{ y: on ? 24 : -24 }}
          animate={{ y: 0 }}
          className="inline-block"
        >
          {on ? "Following" : "Follow shop"}
        </m.span>
      </button>
      {error && (
        <p role="alert" className="basis-full">
          {error}
        </p>
      )}
    </>
  );
}
