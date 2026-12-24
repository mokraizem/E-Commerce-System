import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import { OFFICE } from "../modules/office";
import type OfficeService from "../modules/office/service";

export const officeOf = (container: MedusaContainer): OfficeService =>
  container.resolve(OFFICE);

/** What an admin stopped, or nothing. */
export async function findHold(container: MedusaContainer, subject_id: string) {
  const [hold] = await officeOf(container).listHolds({ subject_id });
  return hold;
}

/** The text that the shop or the customer will read. */
export function readReason(body: unknown) {
  const { reason } = (body ?? {}) as { reason?: unknown };
  const text = typeof reason === "string" ? reason.trim() : "";
  if (!text || text.length > 500) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Give a reason of up to 500 characters.",
    );
  }
  return text;
}
