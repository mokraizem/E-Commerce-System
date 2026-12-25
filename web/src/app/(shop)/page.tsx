import { NewStall } from "@/components/home/new-stall";
import { Parcels } from "@/components/home/parcels";
import { type OnShelf, Shelf } from "@/components/home/shelf";
import { Street } from "@/components/home/street";
import { SiteFooter } from "@/components/site-footer";
import { SHELF_HEIGHT, type Stocked } from "@/lib/market";
import { getViewer } from "@/lib/session";
import { getCommission, getStreet } from "@/lib/shops";
import { type Asked, Goods } from "./browse/goods";

const IN_THE_TRAY = 12;
const AT_FIRST = 8;

export default async function Page({ searchParams }: { searchParams: Asked }) {
  const [viewer, { stalls, count }, commission] = await Promise.all([
    getViewer(),
    getStreet(),
    getCommission(),
  ]);
  const products = takeTurns(
    shuffled(stalls.filter((s) => !s.shop.closed)).map((s) => ({
      ...s,
      products: shuffled(s.products),
    })),
  );
  const onShelf = products.filter(
    (p): p is OnShelf => !!p.size && p.size.height <= SHELF_HEIGHT,
  );
  const openShop = viewer?.role === "vendor" ? "/vendor" : "/join?as=vendor";

  return (
    <>
      <main>
        <Street stalls={stalls} count={count} openShop={openShop} />
        {products.length > 0 && (
          <section aria-label="All products" className="page-width pt-22 pb-10">
            <Goods searchParams={searchParams} path="/" step={AT_FIRST} />
          </section>
        )}
        {onShelf.length > 0 && <Shelf products={onShelf} />}
        {products.length > 0 && viewer?.role !== "admin" && (
          <Parcels
            products={products.slice(0, IN_THE_TRAY)}
            signedIn={viewer?.role === "customer"}
          />
        )}
        <NewStall openShop={openShop} commission={commission.usual} />
      </main>
      <SiteFooter />
    </>
  );
}

/** One product from each shop, then the second of each, so no shop fills a row by itself. */
function takeTurns(stalls: Stocked[]) {
  const longest = Math.max(0, ...stalls.map((s) => s.products.length));
  return Array.from({ length: longest }, (_, i) =>
    stalls.flatMap(({ products }) => products[i] ?? []),
  ).flat();
}

/** Every visit shows other things first. */
const shuffled = <T,>(list: T[]) =>
  list
    .map((item) => ({ item, place: Math.random() }))
    .sort((a, b) => a.place - b.place)
    .map(({ item }) => item);
