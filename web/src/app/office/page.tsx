import type { Metadata } from "next";
import {
  findCustomers,
  findProducts,
  findShops,
  getCommission,
  getLog,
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
  if ((await getViewer())?.role !== "admin") return <OfficeSignIn />;

  const [waiting, shops, products, customers, commission, log] =
    await Promise.all([
      getWaiting(),
      findShops({ words: "", sort: "new" }, PAGE),
      findProducts({ words: "", hidden: false }, PAGE),
      findCustomers({ words: "", blocked: false }, PAGE),
      getCommission(),
      getLog({}, PAGE),
    ]);
  return (
    <Office
      waiting={waiting}
      shops={shops}
      products={products}
      customers={customers}
      commission={commission}
      log={log}
    />
  );
}
