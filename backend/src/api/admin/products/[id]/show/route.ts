import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ProductStatus } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { officeOf } from "../../../../../lib/holds";

/** Puts a product back on sale. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params;
  // The hold goes first, or it would stop this too.
  await officeOf(req.scope).deleteHolds({ subject_id: id });
  await updateProductsWorkflow(req.scope).run({
    input: { selector: { id }, update: { status: ProductStatus.PUBLISHED } },
  });
  res.sendStatus(204);
}
