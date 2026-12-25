import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { newReturn, startReturn } from "../../../lib/returns";
import { parse } from "../../../lib/vendor-request";

/** Starts to send something back. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const id = await startReturn(
    req.scope,
    req.auth_context.actor_id,
    parse(newReturn, req.body),
  );
  res.status(201).json({ id });
}
