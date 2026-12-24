import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { updateSellersWorkflow } from "@mercurjs/core/workflows";

/** The ways to pay that a shop can turn on. */
export const METHODS = ["card", "paypal", "cash"] as const;
export type Method = (typeof METHODS)[number];

/** Accepts any order without moving money. */
const TEST_PROVIDER = "pp_system_default";

/**
 * Which payment company handles a way to pay. A way without one can't be used yet.
 * To plug in a card company, register its provider in medusa-config.ts and name it here.
 */
export const providers: Partial<Record<Method, string>> =
  process.env.NODE_ENV === "production" ? {} : { card: TEST_PROVIDER };

export const isTest = (provider: string) => provider === TEST_PROVIDER;

/** What a shop turned on. A shop that never chose takes cards. */
export function methodsOf(metadata?: Record<string, unknown> | null): Method[] {
  const { payments } = metadata ?? {};
  return Array.isArray(payments)
    ? METHODS.filter((m) => payments.includes(m))
    : ["card"];
}

/** The shops among these that don't take this way to pay. */
export async function shopsRefusing(
  container: MedusaContainer,
  method: Method,
  sellers: string[],
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["name", "metadata"],
    filters: { id: sellers },
  });
  return data
    .filter((seller) => !methodsOf(seller.metadata).includes(method))
    .map((seller) => seller.name);
}

async function metadataOf(container: MedusaContainer, shop: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["metadata"],
    filters: { id: shop },
  });
  return data[0]?.metadata;
}

export const methodsOfShop = async (container: MedusaContainer, shop: string) =>
  methodsOf(await metadataOf(container, shop));

/** Sets what a shop takes. With nothing on, nobody can buy from it. */
export async function setMethods(
  container: MedusaContainer,
  shop: string,
  methods: Method[],
) {
  const metadata = await metadataOf(container, shop);
  const before = methodsOf(metadata);
  if (methods.some((m) => !providers[m] && !before.includes(m)))
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "The market can't take this way to pay yet.",
    );
  await updateSellersWorkflow(container).run({
    input: {
      selector: { id: shop },
      update: { metadata: { ...metadata, payments: methods } },
    },
  });
}
