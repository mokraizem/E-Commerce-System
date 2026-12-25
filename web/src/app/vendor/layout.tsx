import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/account-menu";
import { ThemeSwitch } from "@/components/theme-switch";
import { getOwnShop, getShopTalks } from "@/lib/own-shop";
import { getViewer } from "@/lib/session";
import { AdminStrip } from "./admin-strip";
import { MyShop, Pages } from "./pages";

const link =
  "inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap max-sm:px-3 hover:bg-ink/9";

export default async function VendorLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [{ shop, at }, viewer, messages] = await Promise.all([
    getOwnShop(),
    getViewer(),
    getShopTalks().catch(() => undefined),
  ]);
  // Only a number in the bar, so the shop opens without it too.
  const waiting = messages?.talks.filter((t) => t.last.is_new).length ?? 0;
  return (
    <>
      <header className="sticky top-3 z-20 h-0 px-3">
        <nav
          aria-label="Your shop"
          className="glass mx-auto flex max-w-250 items-center gap-1 rounded-full p-1.5 max-sm:gap-0.5 max-sm:text-small font-medium"
        >
          {viewer && <AccountMenu viewer={viewer} />}
          {/* A phone has no room for the name. The menu shows it. */}
          <MyShop
            className={`${link} font-extrabold min-w-0 tracking-tight max-sm:hidden`}
          >
            <span className="truncate">{shop.name}</span>
          </MyShop>
          <Pages className={link} waiting={waiting} />
          <Link
            href={`/shops/${shop.handle}`}
            className={`${link} max-lg:hidden`}
          >
            See my shop
          </Link>
          <ThemeSwitch />
        </nav>
      </header>
      {at === "/vendor" ? (
        children
      ) : (
        <AdminStrip shop={shop}>{children}</AdminStrip>
      )}
    </>
  );
}
