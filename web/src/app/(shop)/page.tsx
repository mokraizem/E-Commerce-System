import { Footer } from "@/components/footer";
import { NewStall } from "@/components/home/new-stall";
import { Parcels } from "@/components/home/parcels";
import { type OnShelf, Shelf } from "@/components/home/shelf";
import { Street } from "@/components/home/street";
import { SHELF_HEIGHT, type Stocked } from "@/lib/market";
import { getViewer } from "@/lib/session";
import { getStreet } from "@/lib/shops";

const IN_THE_TRAY = 12;

export default async function Page() {
  const [viewer, { stalls, count }] = await Promise.all([
    getViewer(),
    getStreet(),
  ]);
  const products = takeTurns(stalls);
  const onShelf = products.filter(
    (p): p is OnShelf => !!p.size && p.size.height <= SHELF_HEIGHT,
  );
  const openShop = viewer?.role === "vendor" ? "/vendor" : "/join?as=vendor";

  return (
    <>
      <main>
        <Street stalls={stalls} count={count} openShop={openShop} />
        {onShelf.length > 0 && <Shelf products={onShelf} />}
        {products.length > 0 && (
          <Parcels
            products={products.slice(0, IN_THE_TRAY)}
            signedIn={viewer?.role === "customer"}
          />
        )}
        <NewStall openShop={openShop} />
      </main>
      <Footer
        shops={stalls.map((s) => s.shop)}
        openShop={openShop}
        signedIn={!!viewer}
      />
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
