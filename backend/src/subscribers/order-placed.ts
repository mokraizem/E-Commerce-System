import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { isCash } from "../lib/cash";
import { finishOf } from "../lib/catalog";
import { mailer, sendMail, siteUrl, stallPicture } from "../lib/mail";
import { countryName, money } from "../lib/money";

const joined = (parts: (string | null | undefined)[], by: string) =>
  parts.filter(Boolean).join(by);

/** A receipt for the customer, and the news for every shop that has to pack something. */
export default mailer(async function orderPlaced({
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
      "orders.metadata",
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
      countryName(at?.country_code),
    ],
    "\n",
  );
  const atDoor = isCash(first);
  const total = orders.reduce((sum, order) => sum + Number(order.total), 0);

  const letters = [
    sendMail({
      to: first.email,
      subject: "Thank you for your order",
      text: joined(
        [
          ...parcels.map(
            ({ order, goods }) =>
              `${order.seller?.name}, ${money(order.total)} with ${money(order.shipping_total)} delivery\n${goods}`,
          ),
          `Total: ${money(total)}`,
          atDoor
            ? `You pay in cash at the door${parcels.length > 1 ? ", for each parcel when it comes" : ""}.`
            : null,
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
        subject: `New order for ${order.seller!.name}`,
        text: `Order ${order.display_id}, ${money(order.total)} with delivery\n${goods}\n\n${atDoor ? `The customer pays ${money(order.total)} in cash at the door. Tell your courier.\n\n` : ""}Send it to:\n${address}`,
        button: { label: "See your orders", url: `${siteUrl}/vendor/orders` },
        footer: "You can write to the customer in your messages on the market.",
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
});

export const config: SubscriberConfig = { event: "order_group.created" };
