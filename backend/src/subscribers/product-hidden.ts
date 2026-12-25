import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { findHold } from "../lib/holds";
import { mailer, sendMail, siteUrl, stallPicture } from "../lib/mail";

export const PRODUCT_HIDDEN = "product.hidden-by-admin";

/** Tells every shop that sells a product why an admin took it off sale. */
export default mailer(async function productHidden({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const [hold, { data: offers }] = await Promise.all([
    findHold(container, data.id),
    query.graph({
      entity: "offer",
      fields: ["product.title", "seller.email", "seller.metadata"],
      filters: { product_id: data.id },
    }),
  ]);
  if (!hold) return;
  const shops = new Map(offers.map((offer) => [offer.seller?.email, offer]));
  for (const [email, offer] of shops) {
    if (!email) continue;
    await sendMail({
      to: email,
      subject: `${offer.product?.title} is off sale`,
      text: `An admin hid this product. They wrote: ${hold.reason}`,
      button: { label: "Go to your shop", url: `${siteUrl}/vendor` },
      footer: "Your other products stay on sale.",
      picture: {
        file: stallPicture(offer.seller?.metadata?.awning, "open"),
        background: "#dcd8d0",
      },
    });
  }
});

export const config: SubscriberConfig = { event: PRODUCT_HIDDEN };
