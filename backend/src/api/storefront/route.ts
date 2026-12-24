import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

/** What the site needs before anything else. All of it is public. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const [{ data: keys }, { data: rates }] = await Promise.all([
    query.graph({
      entity: "api_key",
      fields: ["token"],
      filters: { type: "publishable", title: "Storefront" },
    }),
    query.graph({
      entity: "commission_rate",
      fields: ["value", "is_default", "rules.reference", "rules.reference_id"],
    }),
  ]);
  res.json({
    // Sent with store requests. It only names a sales channel.
    publishable_key: keys[0]?.token,
    /** The percentage the market takes, and the categories that have a rate of their own. */
    commission: {
      usual: Number(rates.find((rate) => rate.is_default)?.value ?? 0),
      categories: Object.fromEntries(
        rates.flatMap(({ value, rules }) => {
          const [rule, ...more] = rules ?? [];
          return rule?.reference === "product_category" && !more.length
            ? [[rule.reference_id, Number(value)]]
            : [];
        }),
      ),
    },
  });
}
