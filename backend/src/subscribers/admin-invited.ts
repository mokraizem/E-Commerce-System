import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework/subscribers";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { mailer, sendMail, siteUrl } from "../lib/mail";

/** Sends the link that makes someone an admin. The office shows the same link, to pass on by hand. */
export default mailer(async function adminInvited({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "invite",
    fields: ["email", "token"],
    filters: { id: event.data.id },
  });
  const [invite] = data;
  if (!invite) return;
  await sendMail({
    to: invite.email,
    subject: "Run the market with us",
    text: "You were asked to be an admin of the market. Choose a password, and the office opens. The link works for one day.",
    button: {
      label: "Choose a password",
      // After the #, so the token never reaches a server log.
      url: `${siteUrl}/office/join#${invite.token}`,
    },
    footer: "If you don't know what this is about, do nothing.",
    picture: { file: "books.png", background: "#ffce1f" },
  });
});

export const config: SubscriberConfig = {
  event: ["invite.created", "invite.resent"],
};
