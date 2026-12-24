import Link from "next/link";
import { Button } from "@/components/button";
import { TurningStall } from "@/components/turning-stall";
import { type Goods, toProduct } from "@/lib/goods";
import { dollars, type Shop } from "@/lib/market";

type Props = { goods: Goods; shop: Shop; onAgain: () => void };

/** The new product on the vendor's own stall, which can be turned. */
export function Saved({ goods, shop, onAgain }: Props) {
  const { name, price, hidden } = goods;
  return (
    <main className="flex min-h-svh flex-col overflow-hidden bg-sky pt-26">
      <div className="page-width flex flex-auto flex-wrap items-end gap-x-18 gap-y-8">
        <div
          role="status"
          className="min-w-0 grow-999 basis-105 self-center py-8 max-sm:basis-full"
        >
          <h1 className="text-[clamp(44px,5.6vw,76px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
            {hidden ? "Saved, and hidden" : "It is on your counter"}
          </h1>
          <p className="mt-5 mb-6 max-w-[38ch] text-lead wrap-anywhere">
            {hidden
              ? `${name} waits in your list. Nobody else can see it until you put it on sale.`
              : `${name} is on sale for ${dollars(price)}. People can find it now.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-14 px-7.5 text-[19px]" onClick={onAgain}>
              Add another
            </Button>
            <Link
              href="/vendor/products"
              className="inline-flex min-h-14 items-center rounded-full bg-raised px-6 font-semibold transition hover:-translate-y-0.5 active:scale-97"
            >
              All your products
            </Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-100 flex-[0_1_400px]">
          <TurningStall shop={shop} goods={[toProduct(goods, shop)]} />
        </div>
      </div>
    </main>
  );
}
