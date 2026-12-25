import type { ReactNode } from "react";
import { NavBar } from "@/components/nav-bar";
import { Shopping } from "@/lib/can-shop";
import { canShop, getViewer } from "@/lib/session";

export default async function ShopLayout({
  children,
}: {
  children: ReactNode;
}) {
  const viewer = await getViewer();
  return (
    <Shopping allowed={canShop(viewer)}>
      <NavBar viewer={viewer} />
      {children}
    </Shopping>
  );
}
