import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { type Asked, Goods } from "./goods";

export const metadata: Metadata = {
  title: "All products, Market",
  description: "Everything that every shop in the market sells.",
};

export default function Page({ searchParams }: { searchParams: Asked }) {
  return (
    <>
      <main className="page-width pt-26 pb-24">
        <Goods searchParams={searchParams} path="/browse" />
      </main>
      <SiteFooter />
    </>
  );
}
