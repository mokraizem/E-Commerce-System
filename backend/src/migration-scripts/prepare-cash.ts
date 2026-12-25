import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows";
import { BUILT_IN, stopMethods, stoppedMethods } from "../lib/payments";

/** Runs once, after create-the-region. Lets orders be paid at the door. */
export default async function prepareCash({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id"],
  });
  await updateRegionsWorkflow(container).run({
    input: { selector: { id: regions.map((r) => r.id) }, update: { payment_providers: [BUILT_IN] } },
  });
  // Online an admin turns it on, after writing down where shops send the commission.
  if (process.env.NODE_ENV === "production")
    await stopMethods(container, [...(await stoppedMethods(container)), "cash"]);
}
