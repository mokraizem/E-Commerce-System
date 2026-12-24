"use client";

import * as m from "motion/react-m";
import {
  type ReactNode,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import type { Result } from "@/app/actions";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { TextArea } from "@/components/text-field";

/** Grey on the white page, with white fields and chips on it. */
export const PANEL =
  "rounded-card bg-[light-dark(#e9ecee,#1f3b41)] p-4 [--color-fill:var(--color-field)]";

/** White on the sky, where fields need the darker plate. */
export const SHEET =
  "rounded-card bg-raised p-5 [--color-field:light-dark(#e9ecee,#12282d)] [--color-fill:var(--color-field)]";

const LATER = "We can't reach the market right now. Try again soon.";

/** Runs a change and keeps what went wrong. */
export function useChange() {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const run = (action: () => Promise<Result>, onDone?: () => void) =>
    start(async () => {
      const result = await action().catch(() => ({ error: LATER }));
      setError(result?.error ?? "");
      if (!result?.error) onDone?.();
    });
  return { error, busy, run, clear: () => setError("") };
}

export function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="font-semibold text-alert not-empty:mt-3">
      {children}
    </p>
  );
}

type SectionProps = {
  id: string;
  title: string;
  /** Search and filters, on the right of the title. */
  tools?: ReactNode;
  children: ReactNode;
};

export function Section({ id, title, tools, children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 pt-20 max-sm:pt-16"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <h2 id={`${id}-title`} className="text-title">
          {title}
        </h2>
        {tools}
      </div>
      {children}
    </section>
  );
}

type SearchProps = {
  label: string;
  value: string;
  onSearch: (words: string) => void;
};

export function Search({ label, value, onSearch }: SearchProps) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onSearch(event.target.value)}
      className="min-h-12 w-72 max-w-full rounded-full bg-fill px-5 font-semibold transition-shadow placeholder:font-normal placeholder:text-muted hover:shadow-[inset_0_0_0_2px_var(--color-ink)] focus:shadow-[inset_0_0_0_3px_var(--color-ink)] focus:outline-none max-sm:w-full"
    />
  );
}

type ListEndProps = {
  shown: number;
  count: number;
  failed: boolean;
  /** Shown when there is nothing. */
  empty: string;
  onMore: () => void;
};

export function ListEnd({ shown, count, failed, empty, onMore }: ListEndProps) {
  return (
    <div role="status" className="mt-4">
      {failed && <p className="font-semibold text-alert">{LATER}</p>}
      {!failed && !count && <p>{empty}</p>}
      {shown < count && (
        <Button look="quiet" onClick={onMore}>
          Show more, {count - shown} left
        </Button>
      )}
    </div>
  );
}

/** Opens under its row. */
export function Fold({ children }: { children: ReactNode }) {
  return (
    <m.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="overflow-clip [overflow-clip-margin:4px]"
    >
      {children}
    </m.div>
  );
}

type StateProps = {
  /** Something an admin stopped stands out. */
  stopped: boolean;
  children: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
};

/** Says how something is, and changes it when pressed. */
export function StateButton({
  stopped,
  children,
  label,
  disabled,
  onPress,
}: StateProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPress}
      className={`min-h-11 rounded-full px-4.5 font-semibold whitespace-nowrap transition active:scale-97 disabled:opacity-60 ${stopped ? "bg-[#c23321] text-white hover:bg-[#a92917]" : "bg-ink/8 hover:bg-ink/16"}`}
    >
      {children}
    </button>
  );
}

type ReasonProps = {
  title: string;
  /** Who reads it. */
  label: string;
  /** Common ones, to pick instead of typing. */
  reasons: string[];
  button: string;
  className?: string;
  onBack: () => void;
  onSend: (reason: string) => Promise<Result>;
  onSent?: () => void;
};

/** The admin picks what is wrong, or writes it. The other side reads this text. */
export function Reason({
  title,
  label,
  reasons,
  button,
  className = PANEL,
  onBack,
  onSend,
  onSent,
}: ReasonProps) {
  const [text, setText] = useState("");
  const { error, busy, run } = useChange();
  const toggle = (reason: string) => {
    const sentence = `${reason}.`;
    setText((old) =>
      (old.includes(sentence)
        ? old.replace(sentence, "").replace(/ {2,}/g, " ")
        : `${old} ${sentence}`
      ).trim(),
    );
  };
  return (
    <div className={className}>
      <strong className="text-lead">{title}</strong>
      <div className="my-3 flex flex-wrap gap-1.5">
        {reasons.map((reason) => (
          <Chip
            key={reason}
            pressed={text.includes(`${reason}.`)}
            onPress={() => toggle(reason)}
          >
            {reason}
          </Chip>
        ))}
      </div>
      <TextArea
        label={label}
        rows={3}
        maxLength={500}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => run(() => onSend(text), onSent)}>
          {busy ? "One moment" : button}
        </Button>
        <Button look="quiet" className="min-h-12" onClick={onBack}>
          Go back
        </Button>
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}

const never = () => () => {};

/** A date in the reader's own time zone, which the server doesn't know. */
export function When({ at, time }: { at: string; time?: boolean }) {
  const here = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const text = new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: time ? undefined : "numeric",
    ...(time && { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    timeZone: here ? undefined : "UTC",
  }).format(new Date(at));
  return (
    <time dateTime={at} className="whitespace-nowrap">
      {text}
    </time>
  );
}
