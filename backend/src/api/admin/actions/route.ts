import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { officeOf } from "../../../lib/holds";

const page = z.object({
  subject_id: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

/** The log of what admins did, newest first. Nothing can change or delete it. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const input = page.safeParse(req.query);
  if (!input.success) {
    res.status(400).json({ message: "Unknown filter." });
    return;
  }
  const { subject_id, limit, offset } = input.data;
  const [actions, count] = await officeOf(req.scope).listAndCountAdminActions(
    subject_id ? { subject_id } : {},
    { take: limit, skip: offset, order: { created_at: "DESC" } },
  );
  res.json({ actions, count });
}
