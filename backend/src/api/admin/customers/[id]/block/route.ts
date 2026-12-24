import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { officeOf, readReason } from "../../../../../lib/holds";

/** Shuts a customer out at once, also where they are already signed in. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params;
  const reason = readReason(req.body);
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  await query.graph(
    { entity: "customer", fields: ["id"], filters: { id } },
    { throwIfKeyNotFound: true },
  );
  await officeOf(req.scope).createHolds({
    kind: "customer",
    subject_id: id,
    reason,
  });
  res.sendStatus(204);
}
