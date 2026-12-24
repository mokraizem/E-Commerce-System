import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import type { z } from "@medusajs/framework/zod";

export type VendorRequest = AuthenticatedMedusaRequest & {
  seller_context: { seller_id: string };
};

/** Mercur has already checked that this person belongs to this shop. */
export const who = (req: VendorRequest) => ({
  shop: req.seller_context.seller_id,
  by: req.auth_context.actor_id,
});

export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const input = schema.safeParse(body);
  if (input.success) return input.data;
  const [issue] = input.error.issues;
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    `${issue?.path.join(".")}: ${issue?.message}`,
  );
}
