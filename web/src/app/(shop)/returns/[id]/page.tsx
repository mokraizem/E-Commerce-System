import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { tokenFor } from "@/lib/session";
import { getReturn } from "@/lib/shops";
import { BoxBack } from "./box-back";

export const metadata: Metadata = { title: "Your return, Market" };

export default async function Page({ params }: PageProps<"/returns/[id]">) {
  const [{ id }, token] = await Promise.all([params, tokenFor("customer")]);
  if (!token) redirect("/sign-in");
  const box = await getReturn(id, token);
  if (!box) notFound();
  return (
    <>
      <main>
        <BoxBack box={box} />
      </main>
      <SiteFooter />
    </>
  );
}
