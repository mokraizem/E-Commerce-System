import { getViewer } from "@/lib/session";
import { DesignCheck } from "./design-check";

export default async function Page() {
  return <DesignCheck signedIn={(await getViewer())?.role === "customer"} />;
}
