import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mailer, sendMail, siteUrl, stallPicture } from "../lib/mail";

/** Tells a vendor that an admin paused their shop, or opened it again. */
export default mailer(async function shopPaused({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["name", "email", "status_reason", "metadata"],
    filters: { id: event.data.id },
  });
  const shop = data[0];
  if (!shop) return;
  const paused = event.name === "seller.suspended";
  await sendMail({
    to: shop.email,
    subject: paused ? `${shop.name} is paused` : `${shop.name} is open again`,
    text: paused
      ? `Customers can't see your shop for now. The admin wrote: ${shop.status_reason}`
      : "Customers can see your shop and buy from it again.",
    button: { label: "Go to your shop", url: `${siteUrl}/vendor` },
    footer: "You get this because you have a shop on the market.",
    picture: {
      file: stallPicture(shop.metadata?.awning, paused ? "empty" : "open"),
      background: paused ? "#dcd8d0" : "#dbecdf",
    },
  });
});

export const config: SubscriberConfig = {
  event: ["seller.suspended", "seller.unsuspended"],
};
