import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { updateStoresWorkflow } from "@medusajs/medusa/core-flows";
import { updateSellersWorkflow } from "@mercurjs/core/workflows";

/** The ways to pay that a shop can turn on. */
export const METHODS = ["card", "paypal", "cash"] as const;
export type Method = (typeof METHODS)[number];

/** Built into Medusa. It accepts any order without moving money. */
export const BUILT_IN = "pp_system_default";

/**
 * Which payment company handles a way to pay. A way without one can't be used yet.
 * To plug in a card company, register its provider in medusa-config.ts and name it here.
 * Cash needs no company: the shop gets it from its courier.
 */
export const providers: Partial<Record<Method, string>> = {
  ...(process.env.NODE_ENV !== "production" && { card: BUILT_IN }),
  cash: BUILT_IN,
};

export const isTest = (method: Method) =>
  method !== "cash" && providers[method] === BUILT_IN;

export async function marketStore(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "store",
    fields: ["id", "metadata"],
  });
  return data[0];
}

const stoppedIn = (metadata?: Record<string, unknown> | null): Method[] => {
  const { payments_off } = metadata ?? {};
  return Array.isArray(payments_off)
    ? METHODS.filter((m) => payments_off.includes(m))
    : [];
};

/** The ways to pay that an admin turned off for the whole market. */
export const stoppedMethods = async (container: MedusaContainer) =>
  stoppedIn((await marketStore(container))?.metadata);

/** The ways to pay that work right now, before a shop's own choice. */
export async function openMethods(container: MedusaContainer) {
  const stopped = await stoppedMethods(container);
  return METHODS.filter((m) => providers[m] && !stopped.includes(m));
}

export const stopMethods = (container: MedusaContainer, off: Method[]) =>
  saveInStore(container, { payments_off: off });

/** Keeps something that counts for the whole market. */
export async function saveInStore(
  container: MedusaContainer,
  change: Record<string, unknown>,
) {
  const store = await marketStore(container);
  if (!store) return;
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: { metadata: { ...store.metadata, ...change } },
    },
  });
}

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
