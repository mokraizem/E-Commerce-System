import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { getViewer, tokenFor } from "@/lib/session";
import { findOffers, getCheckout, getFollowed, getOrders } from "@/lib/shops";
import { Again } from "./again";
import { Details } from "./details";
import { Followed } from "./followed";
import { OnTheWay } from "./on-the-way";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "Your account, Market" };

const AGAIN = 8;

export default async function Page() {
  const [viewer, token] = await Promise.all([
    getViewer(),
    tokenFor("customer"),
  ]);
  if (viewer?.role !== "customer" || !token) redirect("/sign-in");
  const [orders, checkout, followed] = await Promise.all([
    getOrders(token),
    getCheckout(token),
    getFollowed(viewer.follows),
  ]);
  return (
    <>
      <main>
        <OnTheWay name={viewer.name} orders={orders ?? []} />
        <Again products={await findBought(orders ?? [])} />
        <div className="page-width flex flex-wrap items-start gap-x-16 gap-y-14 py-20">
          <Orders orders={orders} />
          <Details
            name={viewer.name}
            email={viewer.email}
            address={checkout?.address}
          />
        </div>
        <Followed stalls={followed} />
      </main>
      <SiteFooter />
    </>
  );
}

/** What someone bought before and can buy now. */
async function findBought(
  orders: NonNullable<Awaited<ReturnType<typeof getOrders>>>,
) {
  const ids = orders
    .flatMap((o) => o.parcels)
    .filter((p) => p.state === "delivered")
    .flatMap((p) => p.items.flatMap((i) => i.offer ?? []));
  const first = [...new Set(ids)].slice(0, AGAIN * 2);
  if (!first.length) return [];
  const found = await findOffers(first).catch(() => []);
  return first
    .flatMap((id) => found.find((p) => p.id === id) ?? [])
    .filter((p) => p.image && !p.soldOut && !p.shop.closed)
    .slice(0, AGAIN);
}
