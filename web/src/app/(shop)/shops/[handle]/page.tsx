import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Stall } from "@/components/stall";
import * as shops from "@/lib/shops";
import { Goods } from "./goods";

type Props = { params: Promise<{ handle: string }> };

const getShop = cache(shops.getShop);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getShop((await params).handle);
  return { title: `${found?.shop.name ?? "Shop"}, Market` };
}

// Delivery, returns, questions and following join this page in later steps.
export default async function Page({ params }: Props) {
  const found = await getShop((await params).handle);
  if (!found) notFound();
  const { shop, about, products } = found;
  return (
    <main>
      <section
        aria-label="Shop"
        style={{ background: shop.color, color: shop.onColor }}
        className="overflow-hidden pt-26"
      >
        <div className="page-width flex flex-wrap items-end gap-x-16 gap-y-6">
          <div className="min-w-0 grow-999 basis-120 pb-16 max-sm:basis-full">
            <h1 className="text-[clamp(52px,9vw,124px)] leading-[0.92] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">
              {shop.name}
            </h1>
            <p className="mt-6 max-w-[42ch] text-lead">{about}</p>
          </div>
          <div className="mx-auto w-full max-w-85 flex-[0_1_340px] transition-transform duration-500 ease-settle hover:-translate-y-3">
            <Stall
              awning={shop.awning}
              name={shop.name}
              goods={products}
              priority
            />
          </div>
        </div>
      </section>
      <Goods products={products} />
    </main>
  );
}
