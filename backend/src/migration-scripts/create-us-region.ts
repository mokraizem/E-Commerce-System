import type { ExecArgs } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createDefaultsWorkflow,
  createRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";
import { linkSellerRegionsWorkflow } from "@mercurjs/core/workflows";

// Placeholders until Mohammed picks the market's country and currency.
const country = "us";
const currency_code = "usd";

/** Runs once, after create-storefront-key. A shop can only set prices in a currency that the market sells in. */
export default async function createUsRegion({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id"],
  });
  if (regions.length) return;
  // A new database has no store settings before the first start, and the region goes in there.
  await createDefaultsWorkflow(container).run();
  const { result } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "Market",
          currency_code,
          countries: [country],
          // The built-in provider accepts any order without money, so it must never run on the live site.
          payment_providers:
            process.env.NODE_ENV === "production" ? [] : ["pp_system_default"],
        },
      ],
    },
  });
  const region = result[0];
  if (!region) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The first region was not created.",
    );
  }
  await updateStoresWorkflow(container).run({
    input: { selector: {}, update: { default_region_id: region.id } },
  });
  // Shops that opened before there was a region.
  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
  });
  if (sellers.length) {
    await linkSellerRegionsWorkflow(container).run({
      input: {
        add: sellers.map(({ id }) => ({ seller_id: id, region_id: region.id })),
      },
    });
  }
}
