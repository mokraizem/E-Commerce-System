"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useRef, useState, useTransition } from "react";
import { askShop } from "@/app/actions";
import { Button } from "@/components/button";
import { TextArea } from "@/components/text-field";
import type { Shop } from "@/lib/market";
import { useSignInWindow } from "@/lib/sign-in-window";
import { paintOf } from "@/lib/stalls";

const READY = [
  "When can you send it?",
  "Can I pick it up?",
  "Do you make it in another colour?",
];

type Props = { shop: Shop; signedIn: boolean };

export function Ask({ shop, signedIn }: Props) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const field = useRef<HTMLDivElement>(null);
  const openSignIn = useSignInWindow((w) => w.open);

  function send() {
    if (!text.trim()) return setError("Write your question first.");
    // What they wrote stays here while they sign in.
    if (!signedIn) return openSignIn();
    start(async () => {
      const result = await askShop(shop.id, text);
      setError(result?.error ?? "");
      setSent(!result);
    });
  }

  return (
    <section
      aria-label="Ask the shop something"
      style={paintOf(shop)}
      className="flex-[1_1_380px] self-start overflow-hidden rounded-sheet bg-(--tint) p-7 max-sm:basis-full max-sm:p-5"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {sent ? (
          <m.div
            key="sent"
            initial={{ opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
          >
            <p role="status" className="text-2xl font-bold">
              Question sent
            </p>
            <p className="mt-2 mb-5">{shop.name} will answer by email.</p>
            <Button
              onClick={() => {
                setSent(false);
                setText("");
              }}
            >
              Ask another
            </Button>
          </m.div>
        ) : (
          // The question leaves to the side, like a letter.
          <m.div
            key="ask"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, x: -120, rotate: -4 }}
          >
            <h2 className="text-2xl font-bold tracking-[-0.01em]">
              Ask the shop something
            </h2>
            <div className="my-4 flex flex-wrap gap-1.5">
              {READY.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => {
                    setText(question);
                    setError("");
                    field.current?.querySelector("textarea")?.focus();
                  }}
                  className="min-h-11 rounded-full bg-raised px-4.5 font-semibold transition hover:-translate-y-0.5 active:scale-97"
                >
                  {question}
                </button>
              ))}
            </div>
            <div ref={field}>
              <TextArea
                label="Your question"
                rows={4}
                maxLength={1000}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="mt-2 text-alert">
                {error}
              </p>
            )}
            <p className="mt-3 text-small">
              {shop.name} answers by email, so it gets to see your email
              address.
            </p>
            <Button onClick={send} disabled={busy} className="mt-4">
              {busy ? "Sending" : "Send question"}
            </Button>
          </m.div>
        )}
      </AnimatePresence>
    </section>
  );
}
