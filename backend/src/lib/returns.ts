import { randomUUID } from "node:crypto";
import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils";
import {
  updateInventoryLevelsWorkflow,
  uploadFilesWorkflow,
} from "@medusajs/medusa/core-flows";
import { updateSellersWorkflow } from "@mercurjs/core/workflows";
import { z } from "@medusajs/framework/zod";
import type { ParcelReturn } from "../modules/aftercare/models/parcel-return";
import { aftercareOf, daysOf, deskOf, saveDesk, shortName, tell } from "./aftercare";
import { backUntil, findOwnOrder } from "./arrivals";
import { finishOf } from "./catalog";
import { siteUrl, stallPicture } from "./mail";
import { money } from "./money";
import { findOrder, moneyOf, refundOrder, type Row, stateOf } from "./orders-office";

/** With one of the first three it is the shop's fault, and the shop pays the courier. */
export const REASONS = ["broken", "wrong", "different", "mind"] as const;
const DAY = 24 * 60 * 60 * 1000;
/** A customer can ask the market when a shop did nothing for this long. */
const PATIENCE = 7 * DAY;

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);
const unknown = () =>
  new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown return.");

type Thing = {
  id: string;
  /** The offer, to put it back on the counter. */
  offer?: string;
  name: string;
  finish: string | null;
  thumbnail: string | null;
  price: number;
  count: number;
  reason: (typeof REASONS)[number];
  note: string;
  photo: string | null;
  /** Where the shop put it. */
  place?: Place;
};
type Place = "sell" | "aside";
type Saved = Omit<InferTypeOf<typeof ParcelReturn>, "items"> & { items: Thing[] };

export const newReturn = z.object({
  order: z.string().max(100),
  items: z
    .array(
      z.object({
        id: z.string().max(100),
        count: z.number().int().min(1),
        reason: z.enum(REASONS),
        note: z.string().trim().max(500).default(""),
        photo: z.string().max(500).nullable().default(null),
      }),
    )
    .min(1)
    .max(100),
});

const cents = (amount: number) => Math.round(amount * 100);
const sumOf = ({ goods, post }: Saved) => Number(goods) + Number(post);

/** One change of a return at a time, so a double click never gives money back twice. */
const alone = <T>(scope: MedusaContainer, key: string, work: () => Promise<T>) =>
  scope.resolve(Modules.LOCKING).execute(`return:${key}`, work, { timeout: 30 });

const list = async (scope: MedusaContainer, filter: Record<string, unknown>) =>
  (await aftercareOf(scope).listParcelReturns(filter, {
    take: 200,
    order: { created_at: "DESC" },
  })) as unknown as Saved[];

async function find(scope: MedusaContainer, filter: Record<string, unknown>) {
  const [found] = await list(scope, filter);
  if (!found) throw unknown();
  return found;
}

const update = (scope: MedusaContainer, change: Partial<Saved> & { id: string }) =>
  aftercareOf(scope).updateParcelReturns(change as never);

/** How many of each thing in an order can still go back. */
export function leftOf(order: Row, returns: { items: Thing[] }[]) {
  const gone = returns.flatMap((r) => r.items);
  return new Map(
    order.items.map((item) => [
      item.id,
      item.quantity -
        gone.filter((g) => g.id === item.id).reduce((sum, g) => sum + g.count, 0),
    ]),
  );
}

export const returnsOf = (scope: MedusaContainer, order_id: string | string[]) =>
  list(scope, { order_id });

/** What the shop adds for the courier: what delivery cost, once per parcel, and never more than what is left of the payment. */
function postOf(order: Row, items: { reason: string }[], goods: number, before: Saved[]) {
  const others = before.filter((r) => r.state !== "refused");
  if (items.every((item) => item.reason === "mind") || others.some((r) => Number(r.post) > 0))
    return 0;
  const promised = others
    .filter((r) => r.state !== "done")
    .reduce((sum, r) => sum + cents(sumOf(r)), 0);
  const { paid, refunded } = moneyOf(order);
  const left = cents(paid - refunded) - promised - cents(goods);
  return Math.max(0, Math.min(cents(order.shipping_total), left)) / 100;
}

export async function startReturn(
  scope: MedusaContainer,
  customer: string,
  input: z.infer<typeof newReturn>,
) {
  return alone(scope, input.order, async () => {
    const order = await findOwnOrder(scope, customer, input.order);
    if (stateOf(order) !== "delivered")
      throw refuse("Say first that this parcel is there.");
    const until = backUntil(order);
    if (!until || until.getTime() < Date.now())
      throw refuse("The days to send something back are over.");
    const before = await returnsOf(scope, order.id);
    const left = leftOf(order, before);
    const ids = new Set(input.items.map((i) => i.id));
    const items = input.items.map((wanted): Thing => {
      const item = order.items.find((i) => i.id === wanted.id);
      if (!item || ids.size !== input.items.length || wanted.count > (left.get(item.id) ?? 0))
        throw refuse("Not all of this can go back. Look at your order again.");
      if (wanted.photo && !isPhoto(wanted.photo))
        throw refuse("Upload the photo first.");
      return {
        id: item.id,
        offer: item.metadata?.offer_id,
        name: item.product_title,
        finish: finishOf(item.variant_title),
        thumbnail: item.thumbnail,
        price: Number(item.unit_price),
        count: wanted.count,
        reason: wanted.reason,
        note: wanted.note,
        photo: wanted.photo,
      };
    });
    const goods = items.reduce((sum, i) => sum + cents(i.price) * i.count, 0) / 100;
    const last = Math.max(0, ...before.map((r) => Number(r.number.split("-")[1])));
    const made = await aftercareOf(scope).createParcelReturns({
      number: `${order.display_id}-${last + 1}`,
      order_id: order.id,
      seller_id: order.seller!.id,
      customer_id: customer,
      state: "packed",
      items: items as never,
      goods,
      post: postOf(order, items, goods, before),
    });
    const desk = await deskOf(scope, order.seller!.id);
    if (!desk.address)
      tell(scope, {
        ...toShop(order, "sap"),
        subject: "Where should returns go?",
        text: `${nameOf(order)} wants to send something back to you, but your shop hasn't said where the boxes go. Write your address on the page about returns.`,
      });
    return made.id;
  });
}

const nameOf = ({ shipping_address: at }: Row) =>
  shortName(at?.first_name, at?.last_name);

const toShop = ({ seller }: Row, background: "sap" | "sun") => ({
  to: seller!.email,
  button: { label: "See what comes back", url: `${siteUrl}/vendor/returns` },
  footer: "You get this because you have a shop on the market.",
  picture: {
    file: stallPicture(seller!.metadata?.awning, "open"),
    background: background === "sun" ? "#ffce1f" : "#dcd8d0",
  },
});
const toCustomer = (order: Row, { id, number }: Saved) => ({
  to: order.email,
  button: { label: "See your return", url: `${siteUrl}/returns/${id}` },
  footer: `This is about return ${number}.`,
  picture: {
    file: stallPicture(order.seller!.metadata?.awning, "open"),
    background: "#dbecdf",
  },
});

const namesOf = ({ items }: Saved) =>
  items
    .map((i) => `${i.count} × ${i.name}${i.finish ? `, ${i.finish}` : ""}`)
    .join("\n");

/** What both sides may see of a return. */
const view = (saved: Saved, order: Row) => ({
  id: saved.id,
  number: saved.number,
  state: saved.state,
  currency: order.currency_code,
  /** Paid at the door, so the shop gives the money back itself. */
  cash: Boolean(order.cash),
  goods: Number(saved.goods),
  post: Number(saved.post),
  sent_at: saved.sent_at,
  here_at: saved.here_at,
  closed_at: saved.closed_at,
  verdict: saved.verdict,
  items: saved.items.map(({ offer, ...item }) => item),
});

/** For the customer who sends it. */
export async function ownReturn(scope: MedusaContainer, customer_id: string, id: string) {
  const saved = await find(scope, { id, customer_id });
  const [order, desk] = await Promise.all([
    findOrder(scope, saved.order_id),
    deskOf(scope, saved.seller_id),
  ]);
  const waits = saved.state === "sent" || saved.state === "here";
  return {
    ...view(saved, order),
    order_id: order.id,
    seller: {
      id: order.seller!.id,
      name: order.seller!.name,
      handle: order.seller!.handle,
      metadata: order.seller!.metadata,
    },
    address: desk.address,
    /** The shop took too long, so the market can be asked. */
    can_ask:
      waits &&
      Boolean(saved.sent_at) &&
      Date.now() - new Date(saved.sent_at!).getTime() > PATIENCE,
    asked_by: saved.state === "asked" ? saved.claimed_by : null,
  };
}

/** The customer gave the box to the courier, took that back, or keeps the things after all. */
export const moveReturn = (
  scope: MedusaContainer,
  customer_id: string,
  id: string,
  to: "sent" | "packed" | "kept",
) =>
  alone(scope, id, async () => {
    const saved = await find(scope, { id, customer_id });
    if (saved.state === to) return;
    if (saved.state !== "packed" && saved.state !== "sent")
      throw refuse("The shop already has this box.");
    if (to === "kept") {
      if (saved.state === "sent") throw refuse("This box is already on its way.");
      await aftercareOf(scope).deleteParcelReturns(id);
      return;
    }
    await update(scope, { id, state: to, sent_at: to === "sent" ? new Date() : null });
    if (to !== "sent") return;
    const order = await findOrder(scope, saved.order_id);
    tell(scope, {
      ...toShop(order, "sap"),
      subject: `A box from ${nameOf(order)} is on its way`,
      text: `“Return ${saved.number}” is written on it. In it:\n${namesOf(saved)}`,
    });
  });

/** The customer waited long enough and asks the market. */
export const askMarket = (
  scope: MedusaContainer,
  customer_id: string,
  id: string,
  claim: string,
) =>
  alone(scope, id, async () => {
    const own = await ownReturn(scope, customer_id, id);
    if (!own.can_ask) throw refuse("Give the shop a few more days first.");
    await update(scope, { id, state: "asked", claim, claimed_by: "customer" });
  });

/** What comes back to a shop, and what it decided about that. */
export async function shopReturns(scope: MedusaContainer, seller_id: string) {
  const [open, desk, { data: sellers }] = await Promise.all([
    list(scope, { seller_id, state: ["packed", "sent", "here", "asked"] }),
    deskOf(scope, seller_id),
    scope.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "seller",
      fields: ["metadata"],
      filters: { id: seller_id },
    }),
  ]);
  return {
    returns: await Promise.all(
      open.map(async (saved) => {
        const order = await findOrder(scope, saved.order_id);
        return {
          ...view(saved, order),
          who: nameOf(order),
          customer: saved.customer_id,
          question: saved.question,
          claim: saved.claimed_by === "shop" ? saved.claim : null,
        };
      }),
    ),
    days: daysOf(sellers[0]?.metadata),
    address: desk.address,
  };
}

export async function saveRules(
  scope: MedusaContainer,
  seller_id: string,
  { days, address }: { days: number; address: string },
) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "seller",
    fields: ["metadata"],
    filters: { id: seller_id },
  });
  await updateSellersWorkflow(scope).run({
    input: {
      selector: { id: seller_id },
      update: { metadata: { ...data[0]?.metadata, returns: days } },
    },
  });
  await saveDesk(scope, seller_id, { address });
}

/** The box is in the shop. */
export const receiveReturn = (scope: MedusaContainer, seller_id: string, id: string) =>
  alone(scope, id, async () => {
    const saved = await find(scope, { id, seller_id });
    if (saved.state !== "packed" && saved.state !== "sent") return;
    const now = new Date();
    await update(scope, {
      id,
      state: "here",
      here_at: now,
      sent_at: saved.sent_at ?? now,
    });
    const order = await findOrder(scope, saved.order_id);
    tell(scope, {
      ...toCustomer(order, saved),
      subject: `Your box is at ${order.seller!.name}`,
      text: "The shop has it and looks inside. You get your money back after that.",
    });
  });

/** Everything is unpacked: the money goes back, and what can be sold again is for sale again. */
export const settleReturn = (
  scope: MedusaContainer,
  seller_id: string,
  by: string,
  id: string,
  places: Record<string, Place>,
) =>
  alone(scope, id, async () => {
    const saved = await find(scope, { id, seller_id });
    if (saved.state === "done") return;
    if (saved.state !== "here") throw refuse("The box has to be here first.");
    const items = saved.items.map((item) => ({ ...item, place: places[item.id] }));
    if (items.some((item) => !item.place))
      throw refuse("Put everything where it belongs first.");
    await giveBack(scope, by, { ...saved, items });
    await Promise.all(
      items
        .filter((item) => item.place === "sell" && item.offer)
        .map((item) => restock(scope, item)),
    );
  });

/** Gives the money back and closes the return. */
async function giveBack(
  scope: MedusaContainer,
  by: string,
  saved: Saved,
  verdict: string | null = null,
) {
  const order = await findOrder(scope, saved.order_id);
  const { refunds, paid, refunded } = moneyOf(order);
  const reason = `Return ${saved.number}`;
  // If the last try stopped halfway, the money has already moved.
  const isPaidBack = refunds.some((r) => r.note === reason);
  // An admin may have given some of it back in the meantime.
  const left = isPaidBack ? Number.POSITIVE_INFINITY : cents(paid - refunded);
  const goods = Math.min(cents(Number(saved.goods)), left) / 100;
  const post = Math.min(cents(Number(saved.post)), left - cents(goods)) / 100;
  const amount = cents(goods + post) / 100;
  if (!isPaidBack && amount > 0)
    await refundOrder(scope, by, order.id, { amount, reason, refunded, goods });
  await update(scope, {
    id: saved.id,
    state: "done",
    items: saved.items,
    goods,
    post,
    verdict,
    closed_at: new Date(),
  });
  tell(scope, {
    ...toCustomer(order, saved),
    subject: amount
      ? `You get ${money(amount, order.currency_code)} back`
      : "You already have your money back",
    text: [
      verdict
        ? `The market decided about your return to ${order.seller!.name}: ${verdict}`
        : `${order.seller!.name} opened your box.`,
      amount
        ? order.cash
          ? "You paid in cash, so the shop gives it back itself. Write to it on the market to agree how."
          : "The money comes back the way you paid."
        : "Everything you paid for this parcel went back to you before.",
    ].join("\n\n"),
  });
}

/** One more to sell. If the product is gone by now, there is nothing to count. */
export async function restock(
  scope: MedusaContainer,
  { offer, count }: { offer?: string; count: number },
) {
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "offer",
    fields: ["inventory_items.id", "inventory_items.location_levels.*"],
    filters: { id: offer },
  });
  // biome-ignore lint/suspicious/noExplicitAny: the query doesn't describe linked modules
  const item = (data[0] as any)?.inventory_items?.[0];
  const level = item?.location_levels?.[0];
  if (!level) return;
  await updateInventoryLevelsWorkflow(scope).run({
    input: {
      updates: [
        {
          id: level.id,
          inventory_item_id: item.id,
          location_id: level.location_id,
          stocked_quantity: Number(level.stocked_quantity) + count,
        },
      ],
    },
  });
}

/** The shop doesn't agree, or answers what the market asked. */
export const disputeReturn = (
  scope: MedusaContainer,
  seller_id: string,
  id: string,
  claim: string,
) =>
  alone(scope, id, async () => {
    const saved = await find(scope, { id, seller_id });
    if (saved.state !== "here" && saved.state !== "asked")
      throw refuse("The box has to be here first.");
    const isAnswer = saved.state === "asked";
    // What the customer wrote stays readable for the market.
    const told =
      isAnswer && saved.claim
        ? `${saved.claim}\n\nThe shop: ${claim}`
        : claim;
    await update(scope, {
      id,
      state: "asked",
      claim: told,
      claimed_by: saved.claimed_by ?? "shop",
      question: null,
    });
    if (isAnswer) return;
    const order = await findOrder(scope, saved.order_id);
    tell(scope, {
      ...toCustomer(order, saved),
      subject: "The market looks at your return",
      text: `${order.seller!.name} opened your box and says: ${claim}\n\nAn admin decides about your money and writes to you.`,
    });
  });

/** For the office: where the two sides don't agree, the oldest first. */
export async function listProblems(scope: MedusaContainer) {
  const open = await list(scope, { state: "asked" });
  return Promise.all(
    open.reverse().map(async (saved) => {
      const order = await findOrder(scope, saved.order_id);
      return {
        ...view(saved, order),
        shop: { id: order.seller!.id, name: order.seller!.name },
        customer: { email: order.email, name: nameOf(order) },
        order: order.display_id,
        claim: saved.claim,
        claimed_by: saved.claimed_by,
        question: saved.question,
      };
    }),
  );
}

export const decideReturn = (
  scope: MedusaContainer,
  by: string,
  id: string,
  side: "customer" | "shop",
  reason: string,
) =>
  alone(scope, id, async () => {
    const saved = await find(scope, { id });
    if (saved.state !== "asked") throw refuse("This was already decided.");
    const order = await findOrder(scope, saved.order_id);
    if (side === "customer") await giveBack(scope, by, saved, reason);
    else {
      await update(scope, {
        id,
        state: "refused",
        verdict: reason,
        closed_at: new Date(),
      });
      tell(scope, {
        ...toCustomer(order, saved),
        subject: "The market decided about your return",
        text: `You don't get money back for it. An admin wrote: ${reason}`,
      });
    }
    tell(scope, {
      ...toShop(order, "sun"),
      subject: `The market decided about return ${saved.number}`,
      text: `${side === "customer" ? `${nameOf(order)} gets ${money(sumOf(saved), order.currency_code)} back.${order.cash ? " They paid in cash, so give it to them yourself." : ""}` : `${nameOf(order)} gets nothing back.`} An admin wrote: ${reason}`,
    });
  });

export const questionShop = (scope: MedusaContainer, id: string, question: string) =>
  alone(scope, id, async () => {
    const saved = await find(scope, { id });
    if (saved.state !== "asked") throw refuse("This was already decided.");
    await update(scope, { id, question });
    const order = await findOrder(scope, saved.order_id);
    tell(scope, {
      ...toShop(order, "sun"),
      subject: `The market asks about return ${saved.number}`,
      text: question,
    });
  });

/** Only what came in through `keepPhoto`, not an address of somewhere else. */
const isPhoto = (url: string) =>
  url.startsWith(`${siteUrl}/media/`) && /return-[^/]+\.(jpeg|png|webp)$/.test(url);

/** A photo of what is wrong. The type is read from the file, not from what the browser says. */
export async function keepPhoto(scope: MedusaContainer, file: Buffer) {
  const start = file.toString("latin1", 0, 12);
  const type = start.startsWith("\xff\xd8\xff")
    ? "jpeg"
    : start.startsWith("\x89PNG")
      ? "png"
      : start.startsWith("RIFF") && start.endsWith("WEBP")
        ? "webp"
        : undefined;
  if (!type)
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use a JPG, PNG or WebP photo.");
  const { result } = await uploadFilesWorkflow(scope).run({
    input: {
      files: [
        {
          filename: `return-${randomUUID()}.${type}`,
          mimeType: `image/${type}`,
          content: file.toString("base64"),
          access: "public",
        },
      ],
    },
  });
  return result[0]!.url;
}
