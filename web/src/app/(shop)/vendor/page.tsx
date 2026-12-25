import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/session";
import { getCommission } from "@/lib/shops";
import { OpenShop } from "./open-shop";
import { HowItGoes, WhatYouKeep } from "./sell-sections";

export const metadata: Metadata = { title: "Your shop, Market" };

export default async function Page() {
  const [viewer, commission] = await Promise.all([
    getViewer(),
    getCommission(),
  ]);
  if (viewer?.role === "admin") redirect("/office#shops");
  if (viewer?.role !== "vendor") redirect("/join?as=vendor");
  return (
    <main>
      <OpenShop
        // A change of status starts the page fresh, so the form closes after it was sent.
        key={viewer.shop?.status}
        shop={viewer.shop}
        askOwner={!viewer.shop && !viewer.name}
      />
      <WhatYouKeep commission={commission.usual} />
      <HowItGoes />
    </main>
  );
}
