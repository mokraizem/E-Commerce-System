import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import type { Talk } from "../modules/aftercare/models/talk";
import { aftercareOf, shortName, tell } from "./aftercare";
import { listCatalog } from "./catalog";
import { announce } from "./live";
import { siteUrl, stallPicture } from "./mail";
import { ordersOf } from "./parcels";

export type Side = "customer" | "shop";
type Saved = InferTypeOf<typeof Talk>;
type Thing = { id: string; name: string; thumbnail: string | null };

/** The newest conversations, and the newest messages in one. */
const TALKS = 100;
const NOTES = 200;
/** What someone can point at in a message. */
const THINGS = 6;
/** A shop's inbox must not fill up because of one person. */
const PER_HOUR = 30;
const HOUR = 3_600_000;

export const message = z
  .object({
    text: z.string().trim().max(1000).default(""),
    /** The product it is about. */
    thing: z.string().max(100).optional(),
  })
  .refine((m) => m.text || m.thing, "Write your message first.");

const query = (scope: MedusaContainer) =>
  scope.resolve(ContainerRegistrationKeys.QUERY);

const sellersOf = async (scope: MedusaContainer, id: string[]) =>
  id.length
    ? (
        await query(scope).graph({
          entity: "seller",
          fields: ["id", "name", "handle", "email", "status", "metadata"],
          filters: { id },
        })
      ).data
    : [];

async function customersOf(scope: MedusaContainer, id: string[]) {
  if (!id.length) return new Map<string, { name: string; email: string }>();
  const { data } = await query(scope).graph({
    entity: "customer",
    fields: ["id", "email", "first_name", "last_name"],
    filters: { id },
  });
  return new Map(
    data.map((c) => [
      c.id,
      { name: shortName(c.first_name, c.last_name), email: c.email ?? "" },
    ]),
  );
}

const talksOf = (scope: MedusaContainer, filter: Record<string, string>) =>
  aftercareOf(scope).listTalks(filter, {
    take: TALKS,
    order: { last_at: "DESC" },
  });

async function findTalk(scope: MedusaContainer, seller_id: string, customer_id: string) {
  const [talk] = await aftercareOf(scope).listTalks({ seller_id, customer_id });
  return talk as Saved | undefined;
}

const isNew = (talk: Saved, side: Side) => {
  const saw = side === "shop" ? talk.shop_saw : talk.customer_saw;
  return talk.last_from !== side && (!saw || new Date(saw) < new Date(talk.last_at));
};

const lineOf = (talk: Saved, side: Side) => ({
  at: talk.last_at,
  text: talk.last_text,
  mine: talk.last_from === side,
  is_new: isNew(talk, side),
});

/** Everyone this person wrote with, the newest first. Nobody sees an email address. */
export async function customerTalks(scope: MedusaContainer, customer_id: string) {
  const talks = await talksOf(scope, { customer_id });
  const sellers = await sellersOf(scope, talks.map((t) => t.seller_id));
  return talks.flatMap((talk) => {
    const seller = sellers.find((s) => s.id === talk.seller_id);
    if (!seller) return [];
    const { id, name, handle, metadata } = seller;
    return { seller: { id, name, handle, metadata }, last: lineOf(talk, "customer") };
  });
}

export async function shopTalks(scope: MedusaContainer, seller_id: string) {
  const talks = await talksOf(scope, { seller_id });
  const customers = await customersOf(scope, talks.map((t) => t.customer_id));
  return talks.map((talk) => ({
    customer: talk.customer_id,
    name: customers.get(talk.customer_id)?.name ?? "A customer",
    last: lineOf(talk, "shop"),
  }));
}

type Item = { product_id: string | null; product_title: string; thumbnail: string | null };
type Order = { display_id: number; items: Item[] };

/** What this customer bought there last. */
async function lastOrder(scope: MedusaContainer, seller: string, customer_id: string) {
  const { data: mine } = await query(scope).graph({
    entity: "order",
    fields: ["id"],
    filters: { customer_id },
  });
  if (!mine.length) return;
  const theirs = new Set(await ordersOf(scope, seller));
  const id = mine.map((o) => o.id).filter((o) => theirs.has(o));
  if (!id.length) return;
  const { data } = await query(scope).graph({
    entity: "order",
    fields: ["display_id", "items.product_id", "items.product_title", "items.thumbnail"],
    filters: { id },
  });
  return (data as unknown as Order[]).sort((a, b) => b.display_id - a.display_id)[0];
}

const unique = (things: Thing[]) => [
  ...new Map(things.map((t) => [t.id, t])).values(),
];

const things = async (scope: MedusaContainer, seller: string, order?: Order) => {
  if (order)
    return unique(
      order.items.flatMap((i) =>
        i.product_id
          ? { id: i.product_id, name: i.product_title, thumbnail: i.thumbnail }
          : [],
      ),
    ).slice(0, THINGS);
  const { products } = await listCatalog(scope, {
    shops: [seller],
    sort: "shop",
    limit: THINGS,
    offset: 0,
  });
  const { data } = await query(scope).graph({
    entity: "offer",
    fields: ["id", "product_id"],
    filters: { id: products.map((p) => p.id) },
  });
  const ids = new Map(data.map((o) => [o.id, o.product_id as string]));
  return products.map((p) => ({
    id: ids.get(p.id) ?? "",
    name: p.title,
    thumbnail: p.thumbnail,
  }));
};

/** One conversation. It can still be empty. */
export async function openTalk(
  scope: MedusaContainer,
  side: Side,
  seller_id: string,
  customer_id: string,
) {
  const [talk, order, [seller], customers] = await Promise.all([
    findTalk(scope, seller_id, customer_id),
    lastOrder(scope, seller_id, customer_id),
    sellersOf(scope, [seller_id]),
    customersOf(scope, [customer_id]),
  ]);
  // A shop can only write to someone who bought or asked something there.
  if (!seller || (side === "shop" && !talk && !order))
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown conversation.");
  const notes = talk
    ? await aftercareOf(scope).listTalkNotes(
        { talk_id: talk.id },
        { take: NOTES, order: { created_at: "DESC" } },
      )
    : [];
  const { id, name, handle, metadata, status } = seller;
  return {
    seller: { id, name, handle, metadata },
    is_open: status === "open",
    customer: customer_id,
    name: customers.get(customer_id)?.name ?? "A customer",
    order: order?.display_id ?? null,
    things: await things(scope, seller_id, order),
    notes: notes.reverse().map((note) => ({
      id: note.id,
      mine: note.from === side,
      text: note.text,
      thing: note.thing as Thing | null,
      at: note.created_at,
    })),
  };
}

export async function writeNote(
  scope: MedusaContainer,
  side: Side,
  seller_id: string,
  customer_id: string,
  input: z.infer<typeof message>,
) {
  const { things, is_open, name } = await openTalk(scope, side, seller_id, customer_id);
  if (!is_open)
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This shop is not open right now.");
  const thing = things.find((t) => t.id === input.thing) ?? null;
  if (input.thing && !thing)
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "That product can't be shown here.");

  const desk = aftercareOf(scope);
  await scope.resolve(Modules.LOCKING).execute(
    `talk:${seller_id}:${customer_id}`,
    async () => {
      const now = new Date();
      const saw = side === "shop" ? { shop_saw: now } : { customer_saw: now };
      const change = {
        last_at: now,
        last_from: side,
        last_text: input.text || thing!.name,
        ...saw,
      };
      const talk = await findTalk(scope, seller_id, customer_id);
      if (side === "customer" && talk) {
        const [, count] = await desk.listAndCountTalkNotes({
          talk_id: talk.id,
          from: "customer",
          created_at: { $gt: new Date(now.getTime() - HOUR) },
        });
        if (count >= PER_HOUR)
          throw new MedusaError(
            MedusaError.Types.NOT_ALLOWED,
            "You wrote a lot in a short time. Try again in an hour.",
          );
      }
      const { id } = talk
        ? await desk.updateTalks({ id: talk.id, ...change })
        : await desk.createTalks({ seller_id, customer_id, ...change });
      await desk.createTalkNotes({ talk_id: id, from: side, text: input.text, thing });
    },
    { timeout: 30 },
  );
  await announce(scope, seller_id, customer_id);

  const [[seller], customers] = await Promise.all([
    sellersOf(scope, [seller_id]),
    customersOf(scope, [customer_id]),
  ]);
  const text = [thing && `About: ${thing.name}`, input.text].filter(Boolean).join("\n\n");
  const picture = {
    file: stallPicture(seller!.metadata?.awning, "open"),
    background: "#bfe2f0",
  };
  const email = customers.get(customer_id)?.email;
  if (side === "customer")
    tell(scope, {
      to: seller!.email,
      subject: `${name} wrote to ${seller!.name}`,
      text,
      button: { label: "Answer", url: `${siteUrl}/vendor/messages?with=${customer_id}` },
      footer: "Answer on the market. Your customer never sees your email address.",
      picture,
    });
  else if (email)
    tell(scope, {
      to: email,
      subject: `${seller!.name} answered you`,
      text,
      button: { label: "See the message", url: `${siteUrl}/messages?with=${seller!.handle}` },
      footer: "Answer on the market. The shop never sees your email address.",
      picture,
    });
}

/** Remembers that this side has read everything. */
export async function sawTalk(
  scope: MedusaContainer,
  side: Side,
  seller_id: string,
  customer_id: string,
) {
  const talk = await findTalk(scope, seller_id, customer_id);
  if (!talk || !isNew(talk, side)) return;
  const now = new Date();
  await aftercareOf(scope).updateTalks({
    id: talk.id,
    ...(side === "shop" ? { shop_saw: now } : { customer_saw: now }),
  });
}

/** The id of an open or paused shop, from the name in its address. */
export async function sellerBy(scope: MedusaContainer, handle: string) {
  const { data } = await query(scope).graph({
    entity: "seller",
    fields: ["id", "status"],
    filters: { handle },
  });
  if (!data[0] || data[0].status === "pending_approval")
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown shop.");
  return data[0].id;
}
