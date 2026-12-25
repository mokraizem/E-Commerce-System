import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mailer, sendMail, siteUrl } from "../lib/mail";

type Reset = { entity_id: string; token: string };

/** Sends the link to choose a new password. Admins get theirs from another admin, never from a public page. */
export default mailer(async function passwordReset({
  event: { data },
  container,
}: SubscriberArgs<Reset>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: identities } = await query.graph({
    entity: "provider_identity",
    fields: ["auth_identity.app_metadata"],
    filters: { entity_id: data.entity_id, provider: "emailpass" },
  });
  if (identities[0]?.auth_identity?.app_metadata?.user_id) return;

  await sendMail({
    to: data.entity_id,
    subject: "Choose a new password",
    text: "Someone asked for a new password for this email. The link works for 15 minutes.",
    // After the #, so the token never reaches a server log.
    button: {
      label: "Choose a new password",
      url: `${siteUrl}/new-password#${data.token}`,
    },
    footer: "If it was not you, do nothing. Your password stays the same.",
    picture: { file: "books.png", background: "#ffce1f" },
  });
});

export const config: SubscriberConfig = { event: "auth.password_reset" };
