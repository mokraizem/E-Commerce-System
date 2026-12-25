import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import {
  isTest,
  METHODS,
  providers,
  stoppedMethods,
  stopMethods,
} from "../../../lib/payments";
import { parse } from "../../../lib/vendor-request";

/** Every way to pay in the market. One without a payment company can't be used at all. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const stopped = await stoppedMethods(req.scope);
  res.json({
    methods: METHODS.map((id) => {
      const provider = providers[id];
      return {
        id,
        on: !stopped.includes(id),
        connected: Boolean(provider),
        test: provider !== undefined && isTest(provider),
      };
    }),
  });
}

const input = z.object({ off: z.array(z.enum(METHODS)) }).strict();

/** Counts at once, in every shop, whatever the shop chose itself. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  await stopMethods(req.scope, parse(input, req.body).off);
  res.sendStatus(204);
}
