import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False on the server, which doesn't know the reader's time zone. */
export const useHere = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
