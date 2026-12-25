import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { isCash } from "../lib/cash";
import { finishOf } from "../lib/catalog";
import { mailer, sendMail, siteUrl, stallPicture } from "../lib/mail";
import { money } from "../lib/money";

/** Tells the customer that a shop gave their parcel to the courier. */
export default mailer(async function parcelSent({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: links } = await query.graph({
    entity: "order_fulfillment",
    fields: ["order_id"],
    filters: { fulfillment_id: event.data.id },
  });
  const id = links[0]?.order_id;
  if (!id) return;
  const [{ data: orders }, { data: groups }] = await Promise.all([
    query.graph({
      entity: "order",
      fields: [
        "display_id",
        "email",
        "metadata",
        "total",
        "currency_code",
        "items.product_title",
        "items.variant_title",
        "items.quantity",
        "seller.name",
        "seller.email",
        "seller.metadata",
      ],
      filters: { id },
    }),
    query.graph({
      entity: "order_group_order",
      fields: ["order_group_id"],
      filters: { order_id: id },
    }),
  ]);
  const [order] = orders;
  const seller = order?.seller;
  if (!order?.email || !seller) return;
  const goods = (order.items ?? []).map((item) => {
    const { product_title, variant_title, quantity } = item!;
    const finish = finishOf(variant_title);
    return `${quantity} × ${product_title}${finish ? `, ${finish}` : ""}`;
  });
  await sendMail({
    to: order.email,
    subject: `Your parcel from ${seller.name} is on its way`,
    text: `The shop gave it to the courier. In it:\n${goods.join("\n")}${isCash(order) ? `\n\nHave ${money(order.total, order.currency_code)} in cash ready for the courier.` : ""}`,
    button: {
      label: "See your parcels",
      url: `${siteUrl}/orders/${groups[0]?.order_group_id}`,
    },
    footer: `This is about order ${order.display_id}. You can write to the shop in your messages on the market.`,
    picture: {
      file: stallPicture(seller.metadata?.awning, "open"),
      background: "#dbecdf",
    },
  });
});

export const config: SubscriberConfig = { event: "shipment.created" };
