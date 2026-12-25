import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { SiteFooter } from "@/components/site-footer";
import { MOST, problemOf } from "@/lib/bag";
import { productPath } from "@/lib/market";
import { getViewer, tokenFor } from "@/lib/session";
import { findOffers, getCheckout } from "@/lib/shops";
import { PayBag, PayOne } from "./payment";

export const metadata: Metadata = { title: "Payment and address, Market" };

type Props = { searchParams: Promise<Record<string, unknown>> };

/** In the address when someone buys one thing right away and leaves the bag as it is. */
const alone = z.object({
  buy: z.string().min(1).max(100),
  count: z.coerce.number().int().min(1).max(MOST),
  /** Names this order, so reloading the page can't buy it twice. */
  order: z.string().regex(/^[0-9a-f]{32}$/),
});

export default async function Page({ searchParams }: Props) {
  const [viewer, token, query] = await Promise.all([
    getViewer(),
    tokenFor("customer"),
    searchParams,
  ]);
  if (viewer?.role === "admin") redirect("/office");
  if (viewer?.role === "vendor") redirect("/vendor");
  // The bag asks them to sign in.
  if (viewer?.role !== "customer" || !token) redirect("/bag");
  const one = alone.safeParse(query).data;
  const [options, [product] = []] = await Promise.all([
    getCheckout(token),
    one && findOffers([one.buy]),
  ]);
  if (one && !product) notFound();
  if (one && product) {
    const item = { product, count: one.count };
    // Its own page says why it can't be bought now.
    if (problemOf(item) || product.shop.delivery === undefined)
      redirect(productPath(product));
  }
  return (
    <>
      <main className="page-width min-h-190 pt-26 pb-24">
        {one && product ? (
          <PayOne
            buyer={viewer}
            options={options}
            item={{ product, count: one.count }}
            order={one.order}
          />
        ) : (
          <PayBag buyer={viewer} options={options} />
        )}
      </main>
      <SiteFooter />
    </>
  );
}
