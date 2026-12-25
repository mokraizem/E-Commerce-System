"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, useEffect } from "react";
import type { Talk } from "@/lib/messages";
import { useMoment } from "@/lib/use-here";
import { Conversation, type ConversationProps } from "./conversation";

export type Person = {
  /** Goes behind `?with=`. */
  id: string;
  name: string;
  /** The colours of a shop. Customers have none. */
  paint?: CSSProperties;
  last?: { at: string; text: string; mine: boolean; is_new: boolean };
};

type Props = Omit<ConversationProps, "talk" | "person"> & {
  title: string;
  people: Person[];
  /** The one that is open. */
  open?: Person;
  talk?: Talk;
  onSeen?: (id: string) => Promise<unknown>;
  /** Shown when nobody wrote yet. */
  empty: React.ReactNode;
};

/** Only in case the line to the market is down. */
const EVERY = 20_000;

/** Everyone someone writes with, and the open conversation next to them. */
export function Messages({
  title,
  people,
  open,
  talk,
  onSeen,
  empty,
  ...rest
}: Props) {
  const router = useRouter();
  const moment = useMoment();
  const isShop = rest.side === "shop";
  const isNew = open?.last?.is_new;
  const id = open?.id;

  // New messages come in by themselves, while the page is in sight.
  useEffect(() => {
    let line: EventSource | undefined;
    const call = () => {
      line = new EventSource(`/live/${rest.side}`);
      line.onmessage = () => router.refresh();
      // After a break, something can have come in meanwhile.
      line.onerror = () => {
        if (line) line.onopen = () => router.refresh();
      };
    };
    const look = () => {
      if (document.visibilityState === "hidden") {
        line?.close();
        line = undefined;
        return;
      }
      if (!line || line.readyState === EventSource.CLOSED) call();
      router.refresh();
    };
    if (document.visibilityState === "visible") call();
    const timer = setInterval(look, EVERY);
    document.addEventListener("visibilitychange", look);
    return () => {
      line?.close();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [router, rest.side]);
  useEffect(() => {
    if (id && isNew) onSeen?.(id).catch(() => {});
  }, [id, isNew, onSeen]);

  return (
    <main
      style={rest.paint}
      className="page-width flex min-h-190 flex-wrap items-stretch gap-x-10 gap-y-6 pt-28 pb-16"
    >
      <section
        aria-label={isShop ? "Customers" : "Shops"}
        className="max-w-full min-w-0 flex-[1_1_300px]"
      >
        <h1 className="mb-6 text-[clamp(40px,4.6vw,60px)] leading-[0.98] font-extrabold tracking-[-0.035em] text-balance">
          {title}
        </h1>
        {!people.length && empty}
        <ul className="flex flex-col gap-2 max-md:-mx-(--page-margin) max-md:flex-row max-md:overflow-x-auto max-md:px-(--page-margin) max-md:pb-1 max-md:[scrollbar-width:none]">
          {people.map((person) => {
            const { last } = person;
            const isOpen = person.id === id;
            const waits = isShop && last && !last.mine;
            return (
              <li key={person.id} className="min-w-0 max-md:flex-[0_0_232px]">
                <Link
                  href={`?with=${encodeURIComponent(person.id)}`}
                  replace
                  scroll={false}
                  aria-current={isOpen ? "true" : undefined}
                  style={person.paint}
                  className={`block rounded-card px-5 py-4 transition duration-250 active:scale-99 ${isOpen ? "bg-(--shop) text-(--on-shop)" : waits ? "bg-sun text-[#16140a] hover:bg-sun/80" : isShop ? "bg-fill hover:bg-ink/14" : "bg-(--tint) hover:brightness-95 dark:hover:brightness-115"}`}
                >
                  <span className="flex justify-between gap-3">
                    <strong className="truncate text-[19px]">
                      {person.name}
                    </strong>
                    {last && (
                      <span className="whitespace-nowrap">
                        {moment(last.at, true)}
                      </span>
                    )}
                  </span>
                  <span
                    className={`block truncate ${last?.is_new || waits ? "font-bold" : ""}`}
                  >
                    {last
                      ? `${last.mine ? "You: " : ""}${last.text}`
                      : "Nothing written yet"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      {talk && open && (
        <Conversation key={open.id} talk={talk} person={open} {...rest} />
      )}
    </main>
  );
}
