import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { tokenFor } from "@/lib/session";
import { getOrder } from "@/lib/shops";
import { SendBack } from "./send-back";

export const metadata: Metadata = { title: "Send something back, Market" };

export default async function Page({
  params,
}: PageProps<"/orders/[id]/back/[number]">) {
  const [{ id, number }, token] = await Promise.all([
    params,
    tokenFor("customer"),
  ]);
  if (!token) redirect("/sign-in");
  const parcel = (await getOrder(id, token))?.find(
    (p) => String(p.number) === number,
  );
  if (!parcel) notFound();
  const isLate = !parcel.back_until || new Date(parcel.back_until) < new Date();
  // The order says how it is with this parcel.
  if (isLate || parcel.items.every((i) => !i.left)) redirect(`/orders/${id}`);
  return (
    <>
      <main>
        <SendBack parcel={parcel} until={parcel.back_until ?? ""} />
      </main>
      <SiteFooter />
    </>
  );
}
