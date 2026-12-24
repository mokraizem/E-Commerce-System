import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { finishOf } from "../lib/catalog";
import { sendMail, siteUrl, stallPicture } from "../lib/mail";

const dollars = (amount: unknown) =>
  `$${Number(amount).toFixed(Number(amount) % 1 ? 2 : 0)}`;

const joined = (parts: (string | null | undefined)[], by: string) =>
  parts.filter(Boolean).join(by);

/** A receipt for the customer, and the news for every shop that has to pack something. */
export default async function orderPlaced({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "order_group",
    fields: [
      "id",
      "orders.display_id",
      "orders.email",
      "orders.total",
      "orders.shipping_total",
      "orders.items.product_title",
      "orders.items.variant_title",
      "orders.items.quantity",
      "orders.shipping_address.*",
      "orders.seller.name",
      "orders.seller.email",
      "orders.seller.metadata",
    ],
    filters: { id: event.data.id },
  });
  const group = data[0];
  const orders = (group?.orders ?? []).flatMap((order) => order ?? []);
  const [first] = orders;
  if (!group || !first?.email) return;

  const parcels = orders.map((order) => ({
    order,
    goods: (order.items ?? [])
      .map((item) => {
        const { product_title, variant_title, quantity } = item!;
        return `${quantity} × ${joined([product_title, finishOf(variant_title)], ", ")}`;
      })
      .join("\n"),
  }));
  const at = first.shipping_address;
  const address = joined(
    [
      joined([at?.first_name, at?.last_name], " "),
      at?.address_1,
      joined([at?.postal_code, at?.city], " "),
      at?.country_code?.toUpperCase(),
    ],
    "\n",
  );
  const total = orders.reduce((sum, order) => sum + Number(order.total), 0);

  const letters = [
    sendMail({
      to: first.email,
      subject: "Thank you for your order",
      text: joined(
        [
          ...parcels.map(
            ({ order, goods }) =>
              `${order.seller?.name}, ${dollars(order.total)} with ${dollars(order.shipping_total)} delivery\n${goods}`,
          ),
          `Total: ${dollars(total)}`,
          `It goes to:\n${address}`,
        ],
        "\n\n",
      ),
      button: { label: "See your parcels", url: `${siteUrl}/orders/${group.id}` },
      footer: "Every shop packs and sends its own parcel.",
      picture: {
        file: stallPicture(first.seller?.metadata?.awning, "open"),
        background: "#dbecdf",
      },
    }),
    ...parcels.map(({ order, goods }) =>
      sendMail({
        to: order.seller!.email,
        replyTo: first.email ?? undefined,
        subject: `New order for ${order.seller!.name}`,
        text: `Order ${order.display_id}, ${dollars(order.total)} with delivery\n${goods}\n\nSend it to:\n${address}`,
        button: { label: "See your orders", url: `${siteUrl}/vendor/orders` },
        footer: "Reply to this email to write to the customer.",
        picture: {
          file: stallPicture(order.seller!.metadata?.awning, "open"),
          background: "#bfe2f0",
        },
      }),
    ),
  ];
  // One address that doesn't work must not keep the others waiting.
  const sent = await Promise.allSettled(letters);
  for (const letter of sent) {
    if (letter.status === "rejected")
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`An email about order ${group.id} was not sent: ${letter.reason}`);
  }
}

export const config: SubscriberConfig = { event: "order_group.created" };
