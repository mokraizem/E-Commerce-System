import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { AFTERCARE } from "../modules/aftercare";
import type AftercareService from "../modules/aftercare/service";
import { sendMail } from "./mail";

export const aftercareOf = (scope: MedusaContainer): AftercareService =>
  scope.resolve(AFTERCARE);

/** How long things can go back, for a shop that didn't choose. */
const USUAL_DAYS = 30;
export const daysOf = (metadata?: Record<string, unknown> | null) =>
  typeof metadata?.returns === "number" ? metadata.returns : USUAL_DAYS;

/** When these orders arrived, for the ones that did. */
export async function arrivalsOf(scope: MedusaContainer, order_id: string[]) {
  if (!order_id.length) return new Map<string, { at: Date; days: number }>();
  const rows = await aftercareOf(scope).listArrivals(
    { order_id },
    { take: order_id.length },
  );
  return new Map(
    rows.map((row) => [row.order_id, { at: new Date(row.created_at), days: row.days }]),
  );
}

export async function deskOf(scope: MedusaContainer, seller_id: string) {
  const [desk] = await aftercareOf(scope).listShopDesks({ seller_id });
  return { id: desk?.id, address: desk?.address ?? "", answers: desk?.answers ?? [] };
}

export async function saveDesk(
  scope: MedusaContainer,
  seller_id: string,
  change: { address?: string; answers?: string[] },
) {
  const { id } = await deskOf(scope, seller_id);
  await (id
    ? aftercareOf(scope).updateShopDesks({ id, ...change })
    : aftercareOf(scope).createShopDesks({ seller_id, ...change }));
}

/** "Lina M.", because a shop doesn't need to know more to answer someone. */
export function shortName(first?: string | null, last?: string | null) {
  const [name, ...rest] = `${first ?? ""} ${last ?? ""}`.trim().split(/\s+/);
  const initial = rest[rest.length - 1]?.[0];
  if (!name) return "A customer";
  return initial ? `${name} ${initial.toUpperCase()}.` : name;
}

/** Everything is on the site too, so an email that can't be sent stops nothing. */
export function tell(
  scope: MedusaContainer,
  letter: Parameters<typeof sendMail>[0],
) {
  sendMail(letter).catch((error) =>
    scope
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`"${letter.subject}" was not sent: ${error.message}`),
  );
}
