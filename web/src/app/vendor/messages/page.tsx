import type { Metadata } from "next";
import {
  keepAnswers,
  sawCustomer,
  writeToCustomer,
} from "@/components/messages/actions";
import { Messages, type Person } from "@/components/messages/messages";
import { inWords } from "@/lib/market";
import { getOwnShop, getShopTalk, getShopTalks } from "@/lib/own-shop";
import { lookOf, paintOf } from "@/lib/stalls";

export const metadata: Metadata = { title: "Your messages, Market" };

export default async function Page({
  searchParams,
}: PageProps<"/vendor/messages">) {
  const [{ with: asked }, { shop, at }, { talks, answers }] = await Promise.all(
    [searchParams, getOwnShop(), getShopTalks()],
  );
  const people = talks.map<Person>(({ customer, name, last }) => ({
    id: customer,
    name,
    last,
  }));
  const id = typeof asked === "string" ? asked : people[0]?.id;
  const talk = id ? await getShopTalk(id) : undefined;
  if (talk && !people.some((p) => p.id === id))
    people.unshift({ id: talk.customer, name: talk.name });
  const waiting = talks.filter((t) => !t.last.mine).length;
  const paint = paintOf(lookOf(shop.awning));
  return (
    <Messages
      side="shop"
      title={
        !talks.length
          ? "No messages yet"
          : waiting
            ? `${inWords(waiting)} to answer`
            : "Everyone has an answer"
      }
      people={people}
      open={people.find((p) => p.id === id)}
      talk={talk}
      paint={paint}
      onSend={writeToCustomer}
      // An admin who looks in doesn't read for the shop.
      onSeen={at === "/vendor" ? sawCustomer : undefined}
      answers={answers}
      onAnswers={keepAnswers}
      empty={
        <p className="max-w-[40ch] text-lead">
          When a customer asks you something, it shows up here and you get an
          email.
        </p>
      }
    />
  );
}
