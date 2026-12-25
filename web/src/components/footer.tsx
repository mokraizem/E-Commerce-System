import Link from "next/link";
import type { ReactNode } from "react";
import type { Shop } from "@/lib/market";
import { ThemeSwitch } from "./theme-switch";

type Props = {
  shops: Shop[];
  openShop: string;
  signedIn: boolean;
  canShop: boolean;
};

/** Each shop's name lights up in its own colour. */
export function Footer({ shops, openShop, signedIn, canShop }: Props) {
  return (
    <footer className="scheme-dark bg-[#15181a] pt-18 pb-10 text-white">
      <div className="page-width grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-x-8 gap-y-10">
        <Column title="Buy">
          <Item href="/browse">All products</Item>
          {canShop && <Item href="/bag">Your bag</Item>}
        </Column>
        {shops.length > 0 && (
          <Column title="Shops">
            {shops.slice(0, 6).map(({ id, handle, name, color, onColor }) => (
              <li key={id}>
                <Link
                  href={`/shops/${handle}`}
                  style={{ "--shop": color, "--on-shop": onColor } as object}
                  className="-mx-3.5 inline-flex min-h-11 items-center rounded-full px-3.5 transition hover:bg-(--shop) hover:text-(--on-shop)"
                >
                  {name}
                </Link>
              </li>
            ))}
          </Column>
        )}
        <Column title="Sell">
          <Item href={openShop}>Open a shop</Item>
        </Column>
        {!signedIn && (
          <Column title="Your account">
            <Item href="/sign-in">Sign in</Item>
            <Item href="/join">Register</Item>
          </Column>
        )}
        <div className="-ml-3 sm:hidden">
          <ThemeSwitch />
        </div>
      </div>
    </footer>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-bold">{title}</p>
      <ul>{children}</ul>
    </div>
  );
}

function Item({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="-mx-3.5 inline-flex min-h-11 items-center rounded-full px-3.5 transition hover:bg-white hover:text-[#15181a]"
      >
        {children}
      </Link>
    </li>
  );
}
