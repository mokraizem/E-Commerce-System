import type { Metadata } from "next";
import { ForgotPassword } from "./forgot-password";

export const metadata: Metadata = { title: "Forgotten password, Market" };

type Props = { searchParams: Promise<{ as?: string }> };

export default async function Page({ searchParams }: Props) {
  const { as } = await searchParams;
  return <ForgotPassword as={as === "vendor" ? "vendor" : "customer"} />;
}
