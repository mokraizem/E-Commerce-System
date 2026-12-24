import type { ReactNode } from "react";
import { NavBar } from "@/components/nav-bar";
import { getViewer } from "@/lib/session";

export default async function ShopLayout({
  children,
}: {
  children: ReactNode;
}) {
  const viewer = await getViewer();
  return (
    <>
      <NavBar role={viewer?.role} />
      {children}
    </>
  );
}
