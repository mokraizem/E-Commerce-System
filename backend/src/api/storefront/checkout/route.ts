import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { buy, marketOf } from "../../../lib/checkout";
import { fullShops } from "../../../lib/cash";
import { isTest, METHODS, openMethods } from "../../../lib/payments";

const line = z.string().trim().min(1).max(200);

const purchase = z.object({
  key: z.string().min(16).max(100),
  items: z
    .array(
      z.object({
        offer: z.string().max(100),
        count: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(100)
    .refine((items) => new Set(items.map((i) => i.offer)).size === items.length),
  address: z.object({
    name: line,
    street: line,
    city: line,
    postcode: z.string().trim().max(20),
    country: z.string().length(2).toLowerCase(),
  }),
  method: z.enum(METHODS),
  total: z.number().min(0),
});

/** What the payment page needs: the ways to pay that work, and where the last order went. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const [{ countries }, open, full, { data: orders }] = await Promise.all([
    marketOf(req.scope),
    openMethods(req.scope),
    fullShops(req.scope),
    query.graph({
      entity: "order",
      fields: ["shipping_address.*"],
      filters: { customer_id: req.auth_context.actor_id },
      pagination: { take: 1, skip: 0, order: { created_at: "DESC" } },
    }),
  ]);
  const last = orders[0]?.shipping_address;
  res.json({
    methods: open.map((id) => ({ id, test: isTest(id) })),
    /** Shops that can't take cash until they paid their commission. */
    no_cash: full,
    countries,
    address: last && {
      name: [last.first_name, last.last_name].filter(Boolean).join(" "),
      street: last.address_1 ?? "",
      city: last.city ?? "",
      postcode: last.postal_code ?? "",
      country: last.country_code ?? "",
    },
  });
}

/** Buys what is in the bag. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const input = purchase.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ message: "Fill in the whole address." });
    return;
  }
  const order = await buy(req.scope, req.auth_context.actor_id, input.data);
  res.status(201).json({ order });
}
