import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { type Filter, type Shop, sorts } from "@/lib/market";
import { getViewer } from "@/lib/session";
import {
  browseProducts,
  getCategories,
  getHighestPrice,
  getShop,
  getShops,
} from "@/lib/shops";
import { Browse } from "./browse";

export const metadata: Metadata = {
  title: "All products, Market",
  description: "Everything that every shop in the market sells.",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (value?: string | string[]) => [value].flat()[0] || undefined;

export default async function Page({ searchParams }: Props) {
  const asked = await searchParams;
  const max = Number(one(asked.max));
  const sort = one(asked.sort);
  const filter: Filter = {
    category: one(asked.category),
    shop: one(asked.shop),
    max: max > 0 ? max : undefined,
    sort: sort && sort in sorts ? (sort as Filter["sort"]) : "shop",
  };
  const [viewer, { shops }, categories, highest, found] = await Promise.all([
    getViewer(),
    getShops(),
    getCategories(),
    getHighestPrice(),
    browseProducts(filter),
  ]);
  return (
    <>
      <main className="page-width pt-26 pb-24">
        <Browse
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
      </main>
      <SiteFooter />
    </>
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
