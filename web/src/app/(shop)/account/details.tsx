"use client";

import * as m from "motion/react-m";
import Link from "next/link";
import { type ReactNode, useState, useTransition } from "react";
import { Button, buttonLook } from "@/components/button";
import { TextField } from "@/components/text-field";
import { type Address, countryName } from "@/lib/market";
import { saveName } from "./actions";

type Props = { name: string; email: string; address?: Address };

/** What the market knows about someone. A row opens when it is pressed. */
export function Details({ name, email, address }: Props) {
  const [open, setOpen] = useState("");
  const row = (title: string, value: string, children: ReactNode) => (
    <Row
      title={title}
      value={value}
      isOpen={open === title}
      onPress={() => setOpen(open === title ? "" : title)}
    >
      {children}
    </Row>
  );
  return (
    <section
      aria-labelledby="details-title"
      className="min-w-0 flex-[1_1_340px] rounded-sheet bg-fill p-7 max-sm:basis-full max-sm:p-5"
    >
      <h2
        id="details-title"
        className="text-[32px] leading-[1.1] font-bold tracking-[-0.02em]"
      >
        Your details
      </h2>
      <div className="mt-3 divide-y divide-ink/18">
        {row(
          "Name",
          name,
          <Name key={name} saved={name} onSaved={() => setOpen("")} />,
        )}
        {row(
          "Email",
          email,
          <p>
            You sign in with it, and get your receipts there. Shops never see
            it.
          </p>,
        )}
        {row(
          "Address",
          address
            ? [
                address.name,
                address.street,
                address.city,
                countryName(address.country),
              ]
                .filter(Boolean)
                .join(", ")
            : "Not known yet",
          <p>
            {address
              ? "Your last order went there. The next one starts with it, and you can change it before you pay."
              : "You fill it in with your first order."}
          </p>,
        )}
        {row(
          "Password",
          "Only you know it",
          <Link href="/forgot-password" className={buttonLook("solid")}>
            Choose a new one
          </Link>,
        )}
      </div>
    </section>
  );
}

type RowProps = {
  title: string;
  value: string;
  isOpen: boolean;
  onPress: () => void;
  children: ReactNode;
};

function Row({ title, value, isOpen, onPress, children }: RowProps) {
  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onPress}
        className="block min-h-14 w-full py-3 text-left wrap-anywhere hover:underline hover:underline-offset-4"
      >
        <strong className="block">{title}</strong>
        {value}
      </button>
      <m.div
        initial={false}
        animate={{
          height: isOpen ? "auto" : 0,
          visibility: isOpen ? "visible" : "hidden",
        }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="-mx-1 overflow-hidden px-1"
      >
        <div className="pt-1 pb-5">{children}</div>
      </m.div>
    </div>
  );
}

function Name({ saved, onSaved }: { saved: string; onSaved: () => void }) {
  const [name, setName] = useState(saved);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const answer = await saveName(name).catch(() => ({
            error: "We can't reach the market right now. Try again soon.",
          }));
          setError(answer.error ?? "");
          if (!answer.error) onSaved();
        });
      }}
    >
      <TextField
        label="Your name"
        autoComplete="name"
        maxLength={80}
        value={name}
        onChange={(event) => setName(event.target.value)}
        extra={
          <Button type="submit" disabled={busy || name.trim() === saved}>
            Save
          </Button>
        }
      />
      <p role="alert" className="font-semibold text-alert not-empty:mt-2">
        {error}
      </p>
    </form>
  );
}
