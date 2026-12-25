import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { tokenFor } from "@/lib/session";
import { getOrder } from "@/lib/shops";
import { Parcels } from "./parcels";

export const metadata: Metadata = { title: "Your parcels, Market" };

export default async function Page({
  params,
  searchParams,
}: PageProps<"/orders/[id]">) {
  const [{ id }, query, token] = await Promise.all([
    params,
    searchParams,
    tokenFor("customer"),
  ]);
  if (!token) redirect("/sign-in");
  const parcels = await getOrder(id, token);
  if (!parcels) notFound();
  return (
    <>
      <main className="page-width min-h-190 pt-26 pb-24">
        <Parcels order={id} parcels={parcels} isNew={query.new !== undefined} />
      </main>
      <SiteFooter />
    </>
  );
}
