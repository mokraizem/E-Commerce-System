import type { ExecArgs } from "@medusajs/framework/types";
import {
  createOrderPayoutsWorkflow,
  createPayoutAccountWorkflow,
  createPayoutReversalsWorkflow,
} from "@mercurjs/core/workflows";

/** Test helper: `medusa exec ./tests/payouts.ts account|pay|reverse <ids>`. Prints one JSON line. */
export default async function payouts({ container, args }: ExecArgs) {
  const [action, ...ids] = args;
  let result: unknown;
  if (action === "account") {
    for (const seller_id of ids) {
      await createPayoutAccountWorkflow(container).run({
        input: { seller_id, data: {}, context: {} },
      });
    }
  } else if (action === "pay") {
    // The test order isn't shipped, so ask only for what this proof needs: the split of the money.
    ({ result } = await createOrderPayoutsWorkflow(container).run({
      input: { order_ids: ids, required_fulfillment_status: "not_fulfilled" },
    }));
  } else {
    ({ result } = await createPayoutReversalsWorkflow(container).run({
      input: { order_ids: ids },
    }));
  }
  console.log(`RESULT ${JSON.stringify(result ?? null)}`);
}
