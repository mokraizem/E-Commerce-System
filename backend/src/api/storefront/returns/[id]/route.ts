import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { moveReturn, ownReturn } from "../../../../lib/returns";
import { parse } from "../../../../lib/vendor-request";

const input = z.object({ to: z.enum(["packed", "sent", "kept"]) }).strict();

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({
    return: await ownReturn(req.scope, req.auth_context.actor_id, req.params.id!),
  });
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { to } = parse(input, req.body);
  await moveReturn(req.scope, req.auth_context.actor_id, req.params.id!, to);
  res.sendStatus(204);
}
