import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules, ProductStatus } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { officeOf, readReason } from "../../../../../lib/holds";
import { PRODUCT_HIDDEN } from "../../../../../subscribers/product-hidden";

/** Takes a product off sale in every shop. Only an admin can put it back. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params;
  const reason = readReason(req.body);
  // The hold comes first, so a vendor can't publish it again in between.
  await officeOf(req.scope).createHolds({
    kind: "product",
    subject_id: id,
    reason,
  });
  try {
    await updateProductsWorkflow(req.scope).run({
      input: { selector: { id }, update: { status: ProductStatus.DRAFT } },
    });
  } catch (error) {
    await officeOf(req.scope).deleteHolds({ subject_id: id });
    throw error;
  }
  await req.scope
    .resolve(Modules.EVENT_BUS)
    .emit({ name: PRODUCT_HIDDEN, data: { id } });
  res.sendStatus(204);
}
