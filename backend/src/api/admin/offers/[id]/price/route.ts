import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { updateOffersWorkflow } from "@mercurjs/core/workflows";

/** Changes what a shop asks for a product. Mercur only lets the shop itself do that. */
export async function POST(
  req: AuthenticatedMedusaRequest<{ price?: unknown }>,
  res: MedusaResponse,
) {
  const { id } = req.params;
  const { price } = req.body;
  if (typeof price !== "number" || !(price > 0) || price > 1_000_000) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The price must be more than zero.",
    );
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph(
    {
      entity: "offer",
      fields: ["prices.id", "prices.currency_code"],
      filters: { id },
    },
    { throwIfKeyNotFound: true },
  );
  const [old] = data[0]?.prices ?? [];
  if (!old) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This product has no price in that shop.",
    );
  }
  await updateOffersWorkflow(req.scope).run({
    input: {
      offers: [
        {
          id,
          prices: [
            { id: old.id, currency_code: old.currency_code, amount: price },
          ],
        },
      ],
      updated_by: req.auth_context.actor_id,
    },
  });
  res.sendStatus(204);
}
