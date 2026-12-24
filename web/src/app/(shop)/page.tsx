import { getViewer } from "@/lib/session";
import { listShops } from "@/lib/shops";
import { DesignCheck } from "./design-check";

export default async function Page() {
  const [viewer, open] = await Promise.all([getViewer(), listShops()]);
  return <DesignCheck signedIn={viewer?.role === "customer"} open={open} />;
}
