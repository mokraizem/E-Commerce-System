import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { isCash } from "../lib/cash";
import { mailer, sendMail, siteUrl, stallPicture } from "../lib/mail";
import { money } from "../lib/money";

export const ORDER_REFUNDED = "order.refunded-by-admin";
export const ORDER_CALLED_OFF = "order.called-off-by-admin";

type Change = { id: string; reason: string; amount?: number };

/** Tells the customer what an admin did with their order, and the shop when it must not send it. */
export default mailer(async function orderChanged({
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
        "metadata",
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
  const atDoor = isCash(order);
  const picture = {
    file: stallPicture(seller.metadata?.awning, cancelled ? "empty" : "open"),
    background: "#dcd8d0",
  };
  const letters = [
    sendMail({
      to: order.email,
      subject: cancelled
        ? `Your order from ${seller.name} is cancelled`
        : `You get ${money(data.amount, order.currency_code)} back`,
      text: cancelled
        ? `An admin of the market cancelled it. They wrote: ${data.reason}\n\n${atDoor ? "You pay nothing for it." : "What you paid for it goes back to you."}`
        : `It is for your order from ${seller.name}. An admin of the market wrote: ${data.reason}${atDoor ? "\n\nYou paid in cash, so the shop gives it back itself. Write to it on the market to agree how." : ""}`,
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
  else if (atDoor)
    letters.push(
      sendMail({
        to: seller.email,
        subject: `Give ${money(data.amount, order.currency_code)} back for order ${order.display_id}`,
        text: `An admin decided it. They wrote: ${data.reason}\n\nThe customer paid you in cash, so give it to them yourself. The market takes its commission on it off what you owe.`,
        button: { label: "See what you owe", url: `${siteUrl}/vendor/payments` },
        footer: "You get this because you have a shop on the market.",
        picture,
      }),
    );
  await Promise.all(letters);
});

export const config: SubscriberConfig = {
  event: [ORDER_REFUNDED, ORDER_CALLED_OFF],
};
