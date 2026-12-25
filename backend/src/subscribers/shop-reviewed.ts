import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mailer, sendMail, siteUrl, stallPicture } from "../lib/mail";

export const SHOP_DECLINED = "shop.declined";

/** Tells a vendor what the admin decided about their shop. */
export default mailer(async function shopReviewed({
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

  const awning = shop.metadata?.awning;
  const footer = "You get this because you applied to open a shop.";
  const url = `${siteUrl}/vendor`;

  if (event.name === SHOP_DECLINED) {
    await sendMail({
      to: shop.email,
      subject: `${shop.name} is not approved yet`,
      text: `The admin wrote: ${shop.status_reason}`,
      button: { label: "Change and send again", url },
      footer,
      picture: { file: stallPicture(awning, "empty"), background: "#bfe2f0" },
    });
  } else {
    await sendMail({
      to: shop.email,
      subject: `${shop.name} is approved`,
      text: "Your shop can open. Turn on a way to be paid and add your first product, then customers can buy.",
      button: { label: "Go to your shop", url, color: "#1f5a32" },
      footer,
      picture: { file: stallPicture(awning, "open"), background: "#dbecdf" },
    });
  }
});

export const config: SubscriberConfig = {
  event: ["seller.approved", SHOP_DECLINED],
};
