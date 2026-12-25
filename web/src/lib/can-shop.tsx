"use client";

import { createContext, type ReactNode, use } from "react";

const CanShop = createContext(true);

/** An admin runs the market and doesn't shop in it, so for them nothing can go in a bag. The backend refuses it too. */
export function Shopping({
  allowed,
  children,
}: {
  allowed: boolean;
  children: ReactNode;
}) {
  return <CanShop value={allowed}>{children}</CanShop>;
}

export const useCanShop = () => use(CanShop);
