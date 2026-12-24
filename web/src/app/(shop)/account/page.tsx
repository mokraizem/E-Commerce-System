import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOut } from "@/components/sign-out";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Your account, Market" };

// Orders, returns and followed shops join this page in step 11.
export default async function Page() {
  const viewer = await getViewer();
  if (viewer?.role !== "customer") redirect("/sign-in");
  return (
    <main className="page-width pt-28 pb-16">
      <h1 className="text-display text-balance">Hello, {viewer.name}</h1>
      <p className="mt-4 mb-6 text-lead">Signed in as {viewer.email}</p>
      <SignOut />
    </main>
  );
}
