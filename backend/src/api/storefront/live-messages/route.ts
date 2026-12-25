import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { stayInTouch } from "../../../lib/live";

export const GET = (req: AuthenticatedMedusaRequest, res: MedusaResponse) =>
  stayInTouch(req, res, req.auth_context.actor_id);
