import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { sendMail, siteUrl, stallPicture } from "../lib/mail";
import { money } from "../lib/money";

export const ORDER_REFUNDED = "order.refunded-by-admin";
export const ORDER_CALLED_OFF = "order.called-off-by-admin";

type Change = { id: string; reason: string; amount?: number };

/** Tells the customer what an admin did with their order, and the shop when it must not send it. */
export default async function orderChanged({
  event: { name, data },
  container,
}: SubscriberArgs<Change>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const [{ data: orders }, { data: groups }] = await Promise.all([
    query.graph({
      entity: "order",
      fields: [
        "display_id",
        "currency_code",
        "email",
        "seller.name",
        "seller.email",
        "seller.metadata",
      ],
      filters: { id: data.id },
    }),
    query.graph({
      entity: "order_group_order",
      fields: ["order_group_id"],
      filters: { order_id: data.id },
    }),
  ]);
  const [order] = orders;
  const seller = order?.seller;
  if (!order?.email || !seller) return;
  const cancelled = name === ORDER_CALLED_OFF;
  const picture = {
    file: stallPicture(seller.metadata?.awning, cancelled ? "empty" : "open"),
    background: "#dcd8d0",
  };
  const letters = [
    sendMail({
      to: order.email,
      replyTo: seller.email,
      subject: cancelled
        ? `Your order from ${seller.name} is cancelled`
        : `You get ${money(data.amount, order.currency_code)} back`,
      text: cancelled
        ? `An admin of the market cancelled it. They wrote: ${data.reason}\n\nWhat you paid for it goes back to you.`
        : `It is for your order from ${seller.name}. An admin of the market wrote: ${data.reason}`,
      button: {
        label: "See your order",
        url: `${siteUrl}/orders/${groups[0]?.order_group_id}`,
      },
      footer: `This is about order ${order.display_id}.`,
      picture,
    }),
  ];
  if (cancelled)
    letters.push(
      sendMail({
        to: seller.email,
        subject: `Don't send order ${order.display_id}`,
        text: `An admin cancelled it. They wrote: ${data.reason}\n\nThe goods are back in your stock.`,
        button: { label: "See your orders", url: `${siteUrl}/vendor/orders` },
        footer: "You get this because you have a shop on the market.",
        picture,
      }),
    );
  await Promise.all(letters);
}

export const config: SubscriberConfig = {
  event: [ORDER_REFUNDED, ORDER_CALLED_OFF],
};
