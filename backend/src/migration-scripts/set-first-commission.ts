import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateCommissionRatesWorkflow } from "@mercurjs/core/workflows";

/** Runs once. The site tells vendors that the market takes 10%, but Mercur starts at 0. An admin can change it. */
export default async function setFirstCommission({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "commission_rate",
    fields: ["id", "value"],
    filters: { is_default: true },
  });
  if (!data[0] || Number(data[0].value) !== 0) return;
  await updateCommissionRatesWorkflow(container).run({
    input: [{ id: data[0].id, value: 10 }],
  });
}
