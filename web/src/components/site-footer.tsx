import { getViewer } from "@/lib/session";
import { getShops } from "@/lib/shops";
import { Footer } from "./footer";

/** The footer with the newest shops, for whoever is looking. */
export async function SiteFooter() {
  const [viewer, { shops }] = await Promise.all([getViewer(), getShops()]);
  return (
    <Footer
      shops={shops}
      openShop={viewer?.role === "vendor" ? "/vendor" : "/join?as=vendor"}
      signedIn={!!viewer}
      canShop={viewer?.role !== "admin"}
    />
  );
}
