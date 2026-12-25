import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False on the server, which doesn't know the reader's time zone. */
export const useHere = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** Writes a date like "19 January", in the reader's own time zone. */
export function useDay() {
  const here = useHere();
  const day = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: here ? undefined : "UTC",
  });
  return (at: string) => day.format(new Date(at));
}

/** Writes "Today, 9:05", "Yesterday, 18:20" or "22 December". Short leaves out the time. */
export function useMoment() {
  const here = useHere();
  const timeZone = here ? undefined : "UTC";
  const day = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone,
  });
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
  return (at: string, short?: boolean) => {
    const date = new Date(at);
    const written = day.format(date);
    const now = Date.now();
    const name =
      written === day.format(now)
        ? "Today"
        : written === day.format(now - 86_400_000)
          ? "Yesterday"
          : undefined;
    if (!name) return written;
    return short ? name : `${name}, ${time.format(date)}`;
  };
}
