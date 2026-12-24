"use client";

import { type ReactNode, useId, useState, useTransition } from "react";
import type { Result } from "@/app/actions";
import { Button } from "./button";
import { TextField } from "./text-field";

type Props = {
  action: (form: FormData) => Promise<Result>;
  button: string;
  /** A new account also asks for a name and a new password. */
  isNew?: boolean;
  onInput?: () => void;
  onDone?: () => void;
  buttonClass?: string;
  children?: ReactNode;
};

export function AccountForm({
  action,
  button,
  isNew,
  onInput,
  onDone,
  buttonClass = "",
  children,
}: Props) {
  const [error, setError] = useState("");
  const [seen, setSeen] = useState(false);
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
          const result = await action(form);
          if (result?.error) setError(result.error);
          else onDone?.();
        });
      }}
      aria-describedby={errorId}
      className="flex flex-col gap-3.5"
    >
      {isNew && <TextField label="Name" name="name" autoComplete="name" />}
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <div className="relative">
        <TextField
          label="Password"
          name="password"
          type={seen ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
        />
        <button
          type="button"
          aria-pressed={seen}
          aria-label="Show password"
          onClick={() => setSeen(!seen)}
          className="absolute right-1 bottom-1 min-h-11 rounded-xl px-3.5 font-semibold text-ink"
        >
          {seen ? "Hide" : "Show"}
        </button>
      </div>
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
        className={`min-h-14 text-[19px] ${buttonClass}`}
      >
        {busy ? "One moment" : button}
      </Button>
      {children}
    </form>
  );
}
