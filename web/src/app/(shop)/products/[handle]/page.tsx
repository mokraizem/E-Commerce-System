import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductDetails } from "@/components/product/product";
import { SiteFooter } from "@/components/site-footer";
import * as shops from "@/lib/shops";

type Props = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const getProduct = cache(shops.getProduct);
const one = (value?: string | string[]) => [value].flat()[0];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getProduct((await params).handle);
  return {
    title: `${page?.name ?? "Product"}, Market`,
    description: page?.about || undefined,
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { handle } = await params;
  const { shop, finish } = await searchParams;
  const page = await getProduct(handle);
  if (!page) notFound();
  return (
    <>
      <main>
        <ProductDetails
          key={handle}
          page={page}
          shop={one(shop)}
          finish={one(finish)}
        />
      </main>
      <SiteFooter />
    </>
  );
}
