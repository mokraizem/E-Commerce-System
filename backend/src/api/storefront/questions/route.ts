import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { sendMail, siteUrl, stallPicture } from "../../../lib/mail";

const question = z.object({
  shop: z.string().max(100),
  text: z.string().trim().min(1).max(1000),
});

/** A shop's inbox must not fill up because of one person. */
const PER_HOUR = 10;
const HOUR = 3_600_000;
const asked = new Map<string, number[]>();

/** Sends a customer's question to a shop's email. The shop answers by email too. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const input = question.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ message: "Write your question first." });
    return;
  }
  const customer_id = req.auth_context.actor_id;
  const now = Date.now();
  const recent = (asked.get(customer_id) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= PER_HOUR) {
    res.status(429).json({ message: "Too many questions for now." });
    return;
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const [{ data: shops }, { data: customers }] = await Promise.all([
    query.graph({
      entity: "seller",
      fields: ["name", "handle", "email", "metadata"],
      filters: { id: input.data.shop, status: "open" },
    }),
    query.graph({
      entity: "customer",
      fields: ["email", "first_name"],
      filters: { id: customer_id },
    }),
  ]);
  const [shop] = shops;
  const [customer] = customers;
  if (!shop || !customer) {
    res.status(404).json({ message: "This shop is not open." });
    return;
  }
  asked.set(customer_id, [...recent, now]);

  await sendMail({
    to: shop.email,
    replyTo: customer.email ?? undefined,
    subject: `A question for ${shop.name}`,
    text: `${customer.first_name || "A customer"} asks: ${input.data.text}`,
    button: { label: "See your shop", url: `${siteUrl}/shops/${shop.handle}` },
    footer: "Reply to this email and your answer goes straight to them.",
    picture: {
      file: stallPicture(shop.metadata?.awning, "open"),
      background: "#bfe2f0",
    },
  });
  res.status(201).json({ sent: true });
}
