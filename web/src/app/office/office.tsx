"use client";

import type { ComponentProps } from "react";
import type { MarketCash } from "@/lib/cash";
import type {
  Admins as AdminsData,
  Customer,
  Dispute,
  LogLine,
  MarketMethod,
  Order,
  Page,
  Product,
  Shop,
} from "@/lib/office-types";
import type { VendorShop, Viewer } from "@/lib/session";
import { findOrders, findProducts } from "./actions";
import { Admins } from "./admins";
import { Applications } from "./applications";
import { Cash } from "./cash";
import { Commission } from "./commission";
import { Customers } from "./customers";
import { Log } from "./log";
import { OfficeBar } from "./office-bar";
import { allOrders, Orders } from "./orders";
import { Payments } from "./payments";
import { Problems } from "./problems";
import { allProducts, Products } from "./products";
import { Shops } from "./shops";
import { useList } from "./use-list";

type Props = {
  viewer: Viewer;
  waiting: VendorShop[];
  orders: Page<Order>;
  problems: Dispute[];
  shops: Page<Shop>;
  products: Page<Product>;
  customers: Page<Customer>;
  methods: MarketMethod[];
  cash: MarketCash;
  admins: AdminsData;
  commission: ComponentProps<typeof Commission>;
  log: Page<LogLine>;
};

export function Office(props: Props) {
  const orders = useList(findOrders, props.orders, allOrders);
  const products = useList(findProducts, props.products, allProducts);
  return (
    <>
      <OfficeBar viewer={props.viewer} />
      <main>
        <Applications shops={props.waiting} />
        <div className="page-width pb-28">
          <Orders list={orders} />
          <Problems problems={props.problems} />
          <Shops
            first={props.shops}
            onProducts={({ id, name }) => {
              products.search({ ...allProducts, shop: { id, name } });
              document.getElementById("products")?.scrollIntoView();
            }}
          />
          <Products list={products} />
          <Customers
            first={props.customers}
            onOrders={({ id, name, email }) => {
              const customer = { id, name: name || email };
              orders.search({ ...allOrders, customer });
              document.getElementById("orders")?.scrollIntoView();
            }}
          />
          <Payments saved={props.methods} />
          <Cash saved={props.cash} />
          <Commission {...props.commission} />
          <Admins {...props.admins} />
          <Log first={props.log} />
        </div>
      </main>
    </>
  );
}
