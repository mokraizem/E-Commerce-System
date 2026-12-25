import type { ReactNode } from "react";
import { NavBar } from "@/components/nav-bar";
import { Shopping } from "@/lib/can-shop";
import { getViewer } from "@/lib/session";

export default async function ShopLayout({
  children,
}: {
  children: ReactNode;
}) {
  const viewer = await getViewer();
  return (
    <Shopping allowed={viewer?.role !== "admin"}>
      <NavBar viewer={viewer} />
      {children}
    </Shopping>
  );
}
