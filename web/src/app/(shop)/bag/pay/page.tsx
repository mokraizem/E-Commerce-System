import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { getViewer, tokenFor } from "@/lib/session";
import { getCheckout } from "@/lib/shops";
import { Payment } from "./payment";

export const metadata: Metadata = { title: "Payment and address, Market" };

export default async function Page() {
  const [viewer, token] = await Promise.all([
    getViewer(),
    tokenFor("customer"),
  ]);
  // The bag asks them to sign in.
  if (viewer?.role !== "customer" || !token) redirect("/bag");
  const options = await getCheckout(token);
  return (
    <>
      <main className="page-width min-h-190 pt-26 pb-24">
        <Payment buyer={viewer} options={options} />
      </main>
      <SiteFooter />
    </>
  );
}
