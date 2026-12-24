import type { Metadata } from "next";
import { backend } from "@/lib/backend";
import { getViewer, tokenFor, toShop } from "@/lib/session";
import { Applications } from "./applications";
import { OfficeSignIn } from "./office-sign-in";

// The public pages don't link here, and search engines are told to stay out.
export const metadata: Metadata = {
  title: "Office",
  robots: { index: false, follow: false },
};

type Sellers = { sellers: Parameters<typeof toShop>[0][] };

export default async function Page() {
  if ((await getViewer())?.role !== "admin") return <OfficeSignIn />;

  const answer = await backend.get<Sellers>(
    "/admin/sellers?status=pending_approval&order=created_at&limit=100",
    { token: await tokenFor("admin") },
  );
  if (!answer.ok) throw new Error(`Applications: ${answer.message}`);
  const waiting = answer.data.sellers
    .map(toShop)
    .filter((shop) => shop.status === "waiting");
  return <Applications shops={waiting} />;
}
