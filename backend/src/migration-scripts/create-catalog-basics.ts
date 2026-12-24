import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows";
import { createOfferConditionsWorkflow } from "@mercurjs/core/workflows";

// The same names a vendor can tick when opening a shop.
const categories = [
  "Sound",
  "Kitchen",
  "Desk",
  "Plants",
  "Toys",
  "Paper",
  "Something else",
];

/** Runs once. Gives the market its first categories, and used goods next to new ones. */
export default async function createCatalogBasics({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: known } = await query.graph({
    entity: "product_category",
    fields: ["name"],
  });
  const missing = categories.filter((c) => !known.some((k) => k.name === c));
  if (missing.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missing.map((name) => ({ name, is_active: true })),
      },
    });
  }
  const { data: conditions } = await query.graph({
    entity: "offer_condition",
    fields: ["code"],
  });
  if (!conditions.some((c) => c.code === "used")) {
    await createOfferConditionsWorkflow(container).run({
      input: {
        offer_conditions: [
          { code: "used", label: "Used, checked", is_active: true, rank: 1 },
        ],
      },
    });
  }
}
