import type { Metadata } from "next";
import { Lost } from "@/components/lost";
import { NavBar } from "@/components/nav-bar";
import { SiteFooter } from "@/components/site-footer";
import { Shopping } from "@/lib/can-shop";
import { canShop, getViewer } from "@/lib/session";
import { getStreet } from "@/lib/shops";

export const metadata: Metadata = { title: "Nobody has a stall here, Market" };

/** Stands outside every layout, so it brings the bar along. */
export default async function NotFound() {
  const [viewer, { stalls }] = await Promise.all([getViewer(), getStreet()]);
  const neighbours = stalls
    .filter(({ shop, products }) => products.length > 0 && !shop.closed)
    .map((stall) => ({ stall, place: Math.random() }))
    .sort((a, b) => a.place - b.place)
    .map(({ stall }) => ({ ...stall, products: stall.products.slice(0, 8) }));
  return (
    <Shopping allowed={canShop(viewer)}>
      <NavBar viewer={viewer} />
      <Lost neighbours={neighbours} />
      <SiteFooter />
    </Shopping>
  );
}
