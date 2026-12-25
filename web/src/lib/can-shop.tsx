"use client";

import { createContext, type ReactNode, use } from "react";

const CanShop = createContext(true);

/** An admin runs the market and a vendor runs a shop. Neither has a bag, so for them nothing can go in one. The backend refuses it too. */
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
