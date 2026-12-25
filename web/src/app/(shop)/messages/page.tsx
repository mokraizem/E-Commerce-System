import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sawShop, writeToShop } from "@/components/messages/actions";
import { Messages, type Person } from "@/components/messages/messages";
import { SiteFooter } from "@/components/site-footer";
import { tokenFor } from "@/lib/session";
import { getTalk, getTalks } from "@/lib/shops";
import { paintOf } from "@/lib/stalls";

export const metadata: Metadata = { title: "Your messages, Market" };

export default async function Page({ searchParams }: PageProps<"/messages">) {
  const [{ with: asked }, token] = await Promise.all([
    searchParams,
    tokenFor("customer"),
  ]);
  if (!token) redirect("/sign-in");
  const talks = await getTalks(token);
  const people = talks.map<Person>(({ shop, last }) => ({
    id: shop.handle,
    name: shop.name,
    paint: paintOf(shop),
    last,
  }));
  const id = typeof asked === "string" ? asked : people[0]?.id;
  const talk = id ? await getTalk(id, token) : undefined;
  if (talk && !people.some((p) => p.id === id)) {
    const { handle, name } = talk.shop;
    people.unshift({ id: handle, name, paint: paintOf(talk.shop) });
  }
  return (
    <>
      <Messages
        side="customer"
        title="Your messages"
        people={people}
        open={people.find((p) => p.id === id)}
        talk={talk}
        onSend={writeToShop}
        onSeen={sawShop}
        empty={
          <p className="max-w-[40ch] text-lead">
            You haven't written to a shop yet. Every shop has a place to ask
            something, under its counter.{" "}
            <Link href="/" className="underline underline-offset-4">
              Walk down the street
            </Link>
          </p>
        }
      />
      <SiteFooter />
    </>
  );
}
