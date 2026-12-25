import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { getViewer, tokenFor } from "@/lib/session";
import { getOrders } from "@/lib/shops";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "Your account, Market" };

// Returns and followed shops join this page in step 11.
export default async function Page() {
  const [viewer, token] = await Promise.all([
    getViewer(),
    tokenFor("customer"),
  ]);
  if (viewer?.role !== "customer" || !token) redirect("/sign-in");
  return (
    <>
      <main className="page-width min-h-170 pt-28 pb-24">
        <h1 className="text-display text-balance wrap-anywhere">
          Hello, {viewer.name}
        </h1>
        <p className="mt-4 text-lead wrap-anywhere">
          Signed in as {viewer.email}
        </p>
        <Orders orders={await getOrders(token)} />
      </main>
      <SiteFooter />
    </>
  );
}
