import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { setArrived } from "../../../../lib/arrivals";
import { parse } from "../../../../lib/vendor-request";

const input = z.object({ arrived: z.boolean() }).strict();

/** The customer says whether a parcel is at the door. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { arrived } = parse(input, req.body);
  await setArrived(req.scope, req.auth_context.actor_id, req.params.id!, arrived);
  res.sendStatus(204);
}
