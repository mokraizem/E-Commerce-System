import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { listOwnOrders } from "../../../lib/own-orders";

/** The newest orders of the customer who asks. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ orders: await listOwnOrders(req.scope, req.auth_context.actor_id) });
}
