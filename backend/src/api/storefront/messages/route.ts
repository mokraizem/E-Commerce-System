import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { customerTalks } from "../../../lib/messages";

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ talks: await customerTalks(req.scope, req.auth_context.actor_id) });
}
