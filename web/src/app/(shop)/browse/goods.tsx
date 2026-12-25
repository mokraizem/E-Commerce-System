import { type Filter, type Shop, sorts } from "@/lib/market";
import { getViewer } from "@/lib/session";
import {
  browseProducts,
  getCategories,
  getHighestPrice,
  getShop,
  getShops,
  PAGE,
} from "@/lib/shops";
import { Browse } from "./browse";

export type Asked = Promise<Record<string, string | string[] | undefined>>;

type Props = {
  searchParams: Asked;
  path: string;
  /** How many products arrive at a time. */
  step?: number;
};

const one = (value?: string | string[]) => [value].flat()[0] || undefined;

/** Everything on sale in a random order, until the visitor chooses a filter or another order. */
export async function Goods({ searchParams, path, step = PAGE }: Props) {
  const asked = await searchParams;
  const max = Number(one(asked.max));
  const sort = one(asked.sort);
  const filter: Filter = {
    category: one(asked.category),
    shop: one(asked.shop),
    max: max > 0 ? max : undefined,
    sort: sort && Object.hasOwn(sorts, sort) ? (sort as Filter["sort"]) : "mix",
    seed: Math.random().toString(36).slice(2, 12),
  };
  const [viewer, { shops }, categories, highest, found] = await Promise.all([
    getViewer(),
    getShops(),
    getCategories(),
    getHighestPrice(),
    browseProducts(filter, 0, step),
  ]);
  return (
    <Browse
      path={path}
      step={step}
      first={filter}
      found={found}
      categories={categories}
      shops={
        await order(
          shops,
          filter.shop,
          viewer?.role === "customer" ? viewer.follows : [],
        )
      }
      highest={highest}
    />
  );
}

/** Shops that the visitor follows come first. A chosen one that isn't among the newest still gets its chip. */
async function order(shops: Shop[], chosen: string | undefined, ids: string[]) {
  const all = [...shops];
  if (chosen && !shops.some((s) => s.handle === chosen)) {
    const found = await getShop(chosen);
    if (found) all.unshift(found.shop);
  }
  return all.sort(
    (a, b) => Number(ids.includes(b.id)) - Number(ids.includes(a.id)),
  );
}
