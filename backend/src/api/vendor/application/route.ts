import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { updateSellersWorkflow } from "@mercurjs/core/workflows";

type VendorRequest = AuthenticatedMedusaRequest & {
  seller_context: { seller_id: string };
};

/** A declined shop applies again. Clearing the reason puts it back on the admin's list. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  await updateSellersWorkflow(req.scope).run({
    input: {
      selector: { id: req.seller_context.seller_id },
      update: { status_reason: null },
    },
  });
  res.sendStatus(204);
}
