import type { Metadata } from "next";
import { NewPassword } from "./new-password";

export const metadata: Metadata = {
  title: "New password, Market",
  robots: { index: false },
};

export default function Page() {
  return <NewPassword />;
}
