"use client";

import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useId, useState, useTransition } from "react";
import type { Result } from "@/app/actions";
import { Button } from "./button";

const LATER = { error: "We can't reach the market right now. Try again soon." };

type Props = {
  action: (form: FormData) => Promise<Result>;
  button: string;
  onInput?: () => void;
  onDone?: (form: FormData) => void;
  buttonClass?: string;
  className?: string;
  /** The fields. */
  children: ReactNode;
  /** Links under the button. */
  footer?: ReactNode;
};

/** Sends its fields to a server action and shows the first thing to fix. */
export function Form({
  action,
  button,
  onInput,
  onDone,
  buttonClass = "",
  className = "",
  children,
  footer,
}: Props) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const errorId = useId();

  return (
    <form
      noValidate
      onInput={() => {
        setError("");
        onInput?.();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        start(async () => {
          const result = await action(form).catch((error) => {
            unstable_rethrow(error); // a redirect
            return LATER;
          });
          if (result?.error) setError(result.error);
          else onDone?.(form);
        });
      }}
      aria-describedby={errorId}
      className={`flex flex-col gap-4 ${className}`}
    >
      {children}
      <p
        id={errorId}
        role="alert"
        className="min-h-6.25 font-semibold text-alert"
      >
        {error}
      </p>
      <Button
        type="submit"
        disabled={busy}
        className={`min-h-14 px-8 text-[19px] ${buttonClass}`}
      >
        {busy ? "One moment" : button}
      </Button>
      {footer}
    </form>
  );
}
