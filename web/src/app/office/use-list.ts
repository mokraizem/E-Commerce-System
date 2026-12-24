import { useCallback, useEffect, useRef, useState } from "react";
import { PAGE, type Page } from "@/lib/office-types";

const simply = (change: () => void) => change();

/** A list that the server searches. It starts with what the page came with, and asks again after every change. */
export function useList<T, Q>(
  load: (query: Q, limit: number) => Promise<Page<T>>,
  first: Page<T>,
  start: Q,
  /** Runs a change of the rows, for example with an animation around it. */
  around: (change: () => void) => void = simply,
) {
  const [query, setQuery] = useState(start);
  const [page, setPage] = useState(first);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const size = useRef(PAGE);

  const ask = useCallback(
    async (next: Q) => {
      const turn = ++latest.current;
      try {
        const answer = await load(next, size.current);
        // An older, slower answer must not replace a newer one.
        if (turn !== latest.current) return;
        around(() => setPage(answer));
        setFailed(false);
      } catch {
        if (turn === latest.current) setFailed(true);
      }
    },
    [load, around],
  );

  // A change anywhere in the office gives the page new data.
  const seen = useRef(first);
  const current = useRef(query);
  current.current = query;
  useEffect(() => {
    if (seen.current === first) return;
    seen.current = first;
    ask(current.current);
  }, [first, ask]);

  // Typing waits a moment, so not every letter becomes a question.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    ...page,
    failed,
    query,
    search(next: Q, wait = 0) {
      size.current = PAGE;
      setQuery(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => ask(next), wait);
    },
    more() {
      size.current = Math.min(200, page.items.length + PAGE);
      ask(query);
    },
  };
}

export type List<T, Q> = ReturnType<typeof useList<T, Q>>;

export const TYPING = 250;
