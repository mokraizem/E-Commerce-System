import type { Metadata } from "next";
import { JoinPage } from "@/components/account-pages";

export const metadata: Metadata = { title: "Create an account, Market" };

type Props = { searchParams: Promise<{ as?: string }> };

export default async function Page({ searchParams }: Props) {
  const { as } = await searchParams;
  return <JoinPage start={as === "vendor" ? "vendor" : "customer"} />;
}
