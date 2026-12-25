import type { Metadata } from "next";
import { Join } from "./join";

export const metadata: Metadata = {
  title: "Become an admin, Market",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Join />;
}
