import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { getViewer } from "@/lib/session";
import { BagPage } from "./bag";

export const metadata: Metadata = { title: "Your bag, Market" };

export default async function Page() {
  const viewer = await getViewer();
  // Admins have no bag.
  if (viewer?.role === "admin") redirect("/office");
  return (
    <>
      <main className="page-width min-h-190 pt-26 pb-24">
        <BagPage signedIn={viewer?.role === "customer"} />
      </main>
      <SiteFooter />
    </>
  );
}
