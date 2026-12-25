import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Ask } from "@/components/shop/ask";
import { Buying } from "@/components/shop/buying";
import { Counter } from "@/components/shop/counter";
import { Follow } from "@/components/shop/follow";
import { SiteFooter } from "@/components/site-footer";
import { TurningStall } from "@/components/turning-stall";
import { canShop, getViewer } from "@/lib/session";
import * as shops from "@/lib/shops";
import { paintOf } from "@/lib/stalls";

type Props = { params: Promise<{ handle: string }> };

const getShop = cache(shops.getShop);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getShop((await params).handle);
  return {
    title: `${found?.shop.name ?? "Shop"}, Market`,
    description: found?.about || undefined,
  };
}

export default async function Page({ params }: Props) {
  const { handle } = await params;
  const [found, viewer, { shops: street }] = await Promise.all([
    getShop(handle),
    getViewer(),
    shops.getShops(),
  ]);
  if (!found) notFound();
  const { shop, about, products } = found;
  const customer = viewer?.role === "customer" ? viewer : undefined;

  // The street goes round, so there is always a stall on both sides.
  const here = street.findIndex((s) => s.id === shop.id);
  const back = street.at(here - 1);
  const next = street[(here + 1) % street.length];
  const isAlone = street.length < 2 || here < 0;

  return (
    <>
      <main>
        <section
          aria-label="Shop"
          style={paintOf(shop)}
          className="overflow-hidden bg-(--shop) pt-26 text-(--on-shop)"
        >
          <div className="page-width flex flex-wrap items-end gap-x-16 gap-y-6">
            <div className="min-w-0 grow-999 basis-120 pb-16 max-sm:basis-full max-sm:pb-2">
              <h1 className="text-[clamp(52px,9vw,124px)] leading-[0.92] font-extrabold tracking-[-0.04em] text-balance wrap-anywhere">
                {shop.name}
              </h1>
              {shop.closed && (
                <p className="mt-6 max-w-[34ch] text-[24px] leading-[1.3] font-bold text-balance">
                  Closed for now. You can look around, and buy again when the
                  shop opens.
                </p>
              )}
              <p className="mt-6 max-w-[42ch] text-lead">{about}</p>
              <div className="mt-7 flex flex-wrap gap-2">
                {canShop(viewer) && (
                  <Follow
                    shop={shop.id}
                    following={!!customer?.follows.includes(shop.id)}
                    signedIn={!!customer}
                  />
                )}
                {!isAlone && back && next && (
                  <>
                    {back !== next && (
                      <Neighbour handle={back.handle}>
                        Back to {back.name}
                      </Neighbour>
                    )}
                    <Neighbour handle={next.handle}>
                      On to {next.name}
                    </Neighbour>
                  </>
                )}
              </div>
            </div>
            <div className="mx-auto w-full max-w-85 flex-[0_1_340px]">
              <TurningStall key={shop.id} shop={shop} goods={products} />
            </div>
          </div>
        </section>
        {/* Another shop's counter starts in its own order. */}
        <Counter key={shop.id} shop={shop} products={products} />
        <div className="page-width flex flex-wrap gap-x-18 gap-y-10 py-22">
          <Buying shop={shop} />
          {canShop(viewer) && (
            <Ask key={shop.id} shop={shop} signedIn={!!customer} />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function Neighbour({
  handle,
  children,
}: {
  handle: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={`/shops/${handle}`}
      className="inline-flex min-h-12 items-center rounded-full bg-[rgb(127_127_127/0.25)] px-5 font-semibold transition hover:bg-(--on-shop) hover:text-(--shop) active:scale-97"
    >
      {children}
    </Link>
  );
}
