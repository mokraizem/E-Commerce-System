import { useCallback, useEffect } from "react";
import { parcelsOf, problemOf, useBag } from "@/lib/bag";
import { checkBag } from "./actions";

/** The bag with today's prices and stock, which can change while something waits in it. */
export function useFreshBag() {
  const { items, later, loaded } = useBag();
  const inside = [...items.map((i) => i.product), ...later]
    .map((p) => p.id)
    .toSorted()
    .join();

  const check = useCallback(async () => {
    const ids = inside ? inside.split(",") : [];
    const found = ids.length ? await checkBag(ids) : undefined;
    if (found) useBag.getState().refresh(ids, found);
  }, [inside]);
  useEffect(() => {
    if (loaded) check().catch(() => {}); // the backend checks again when paying
  }, [loaded, check]);

  const parcels = parcelsOf(items);
  const isReady =
    parcels.length > 0 &&
    parcels.every((p) => p.shop.delivery !== undefined) &&
    !items.some(problemOf);
  return { parcels, later, loaded, isReady, check };
}
