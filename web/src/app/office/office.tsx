"use client";

import type { ComponentProps } from "react";
import type {
  Customer,
  LogLine,
  Page,
  Product,
  Shop,
} from "@/lib/office-types";
import type { VendorShop } from "@/lib/session";
import { findProducts } from "./actions";
import { Applications } from "./applications";
import { Commission } from "./commission";
import { Customers } from "./customers";
import { Log } from "./log";
import { OfficeBar } from "./office-bar";
import { allProducts, Products } from "./products";
import { Shops } from "./shops";
import { useList } from "./use-list";

type Props = {
  waiting: VendorShop[];
  shops: Page<Shop>;
  products: Page<Product>;
  customers: Page<Customer>;
  commission: ComponentProps<typeof Commission>;
  log: Page<LogLine>;
};

export function Office(props: Props) {
  const products = useList(findProducts, props.products, allProducts);
  return (
    <>
      <OfficeBar />
      <main>
        <Applications shops={props.waiting} />
        <div className="page-width pb-28">
          <Shops
            first={props.shops}
            onProducts={({ id, name }) => {
              products.search({ ...allProducts, shop: { id, name } });
              document.getElementById("products")?.scrollIntoView();
            }}
          />
          <Products list={products} />
          <Customers first={props.customers} />
          <Commission {...props.commission} />
          <Log first={props.log} />
        </div>
      </main>
    </>
  );
}
