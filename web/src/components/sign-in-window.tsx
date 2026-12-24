"use client";

import { AnimatePresence, useDragControls } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { signInHere, signUpHere } from "@/app/actions";
import { useBag } from "@/lib/bag";
import { useSignInWindow } from "@/lib/sign-in-window";
import { AccountForm } from "./account-form";

const CLOSE_AFTER = 120; // px the window has to be dragged down

const textButton = "min-h-11 underline underline-offset-3";

/** Signing in without leaving the page. The page behind it is blurred. */
export default function SignInWindow() {
  const { isOpen, note, close } = useSignInWindow();

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(close, 4500);
    return () => clearTimeout(timer);
  }, [note, close]);

  return (
    <>
      <AnimatePresence>{isOpen && <Panel key="window" />}</AnimatePresence>
      <div
        role="status"
        className="fixed inset-x-3 bottom-8 grid place-items-center"
      >
        <AnimatePresence>
          {note && (
            <m.p
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              className="rounded-full bg-ink px-6 py-3.5 font-semibold text-paper"
            >
              {note}
            </m.p>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function Panel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isNew, setNew] = useState(false);
  const close = useSignInWindow((w) => w.close);
  const items = useBag((bag) => bag.items);
  const drag = useDragControls();
  const goods = items.slice(0, 4).map((i) => i.product);
  const keep = () =>
    close(
      goods.length ? "Your bag is kept. Sign in when you want to pay." : "",
    );

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Closing it gives the focus back to the button that opened it.
    return () => element?.close();
  }, []);

  const back = goods.length > 0;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="window-title"
      data-lenis-prevent
      onCancel={(event) => {
        event.preventDefault();
        keep();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-transparent text-ink backdrop:bg-transparent"
    >
      <m.div
        aria-hidden="true"
        onClick={keep}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-[light-dark(rgb(21_24_26/0.14),rgb(5_16_19/0.4))] backdrop-blur-[11px] backdrop-saturate-115"
      />
      <div className="pointer-events-none relative flex min-h-full items-end justify-center px-3 pt-6 pb-3 sm:items-center">
        <m.div
          drag="y"
          dragControls={drag}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 1 }}
          onDragEnd={(_, { offset }) => offset.y > CLOSE_AFTER && keep()}
          initial={{ y: "60%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "60%", opacity: 0 }}
          transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
          className="pointer-events-auto w-full max-w-120"
        >
          {/* What is in the bag stands on the window's edge. */}
          <div className="flex items-end justify-center gap-4.5 px-7">
            {goods.map((p) => (
              <Image
                key={p.id}
                src={p.image}
                alt={p.name}
                title={p.name}
                {...(typeof p.image === "string" && {
                  width: 240,
                  height: 240,
                })}
                draggable={false}
                className={`w-auto max-w-[24%] min-w-0 transition-transform duration-300 ease-settle hover:-translate-y-3.5 ${typeof p.image === "string" ? "mb-3 size-24 rounded-card-inner object-cover" : "h-auto max-h-30"}`}
              />
            ))}
          </div>
          <div className="rounded-sheet bg-raised px-8 [--color-field:light-dark(#e9ecee,#12282d)] pb-6 shadow-[0_30px_80px_rgb(10_30_40/0.35)] max-sm:px-5">
            <div
              onPointerDown={(event) => drag.start(event)}
              title="Drag down to close"
              className="grid h-8 cursor-grab touch-none place-items-center active:cursor-grabbing"
            >
              <span className="h-1.25 w-11 rounded-full bg-muted" />
            </div>
            <h2
              id="window-title"
              className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]"
            >
              {isNew ? "Create your account" : "Sign in to pay"}
            </h2>
            <p className="mt-2 mb-5">
              {back
                ? "Your bag stays as it is, here on this page."
                : "You stay on this page."}
            </p>
            <AccountForm
              key={String(isNew)}
              isNew={isNew}
              action={isNew ? signUpHere : signInHere}
              button={isNew ? "Create account and go on" : "Sign in and go on"}
              onDone={() =>
                close(
                  back
                    ? "Signed in. Your bag is as you left it."
                    : "Signed in.",
                )
              }
            />
            <div className="mt-2 flex flex-wrap justify-between gap-x-5">
              <button
                type="button"
                className={textButton}
                onClick={() => setNew(!isNew)}
              >
                {isNew ? "I have an account" : "Create an account"}
              </button>
              <button type="button" className={textButton} onClick={keep}>
                Keep looking
              </button>
            </div>
          </div>
        </m.div>
      </div>
    </dialog>
  );
}
