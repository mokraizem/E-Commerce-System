import type { Metadata } from "next";
import {
  findCustomers,
  findOrders,
  findProducts,
  findShops,
  getAdmins,
  getCash,
  getCommission,
  getLog,
  getMarketMethods,
  getProblems,
  getWaiting,
} from "@/lib/office";
import { PAGE } from "@/lib/office-types";
import { getViewer } from "@/lib/session";
import { Office } from "./office";
import { OfficeSignIn } from "./office-sign-in";

// The public pages don't link here, and search engines are told to stay out.
export const metadata: Metadata = {
  title: "Office",
  robots: { index: false, follow: false },
};

export default async function Page() {
  const viewer = await getViewer();
  if (viewer?.role !== "admin") return <OfficeSignIn />;

  const [
    waiting,
    orders,
    problems,
    shops,
    products,
    customers,
    methods,
    cash,
    commission,
    admins,
    log,
  ] = await Promise.all([
    getWaiting(),
    findOrders({ words: "" }, PAGE),
    getProblems(),
    findShops({ words: "", sort: "new" }, PAGE),
    findProducts({ words: "", hidden: false }, PAGE),
    findCustomers({ words: "", blocked: false }, PAGE),
    getMarketMethods(),
    getCash(),
    getCommission(),
    getAdmins(),
    getLog({}, PAGE),
  ]);
  return (
    <Office
      viewer={viewer}
      waiting={waiting}
      orders={orders}
      problems={problems}
      shops={shops}
      products={products}
      customers={customers}
      methods={methods}
      cash={cash}
      commission={commission}
      admins={admins}
      log={log}
    />
  );
}
