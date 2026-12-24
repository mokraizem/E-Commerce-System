import type { Metadata } from "next";
import { SignInPage } from "@/components/account-pages";

export const metadata: Metadata = { title: "Sign in, Market" };

type Props = { searchParams: Promise<{ as?: string }> };

export default async function Page({ searchParams }: Props) {
  const { as } = await searchParams;
  return <SignInPage start={as === "vendor" ? "vendor" : "customer"} />;
}
