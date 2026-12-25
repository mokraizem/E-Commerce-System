import type { MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import {
  isTest,
  METHODS,
  methodsOfShop,
  openMethods,
  providers,
  setMethods,
} from "../../../lib/payments";
import { parse, type VendorRequest, who } from "../../../lib/vendor-request";

/** Every way to pay, which ones this shop takes, and which ones the market can handle. */
export async function GET(req: VendorRequest, res: MedusaResponse) {
  const [on, open] = await Promise.all([
    methodsOfShop(req.scope, who(req).shop),
    openMethods(req.scope),
  ]);
  res.json({
    methods: METHODS.map((id) => {
      const provider = providers[id];
      return {
        id,
        on: on.includes(id),
        works: open.includes(id),
        test: provider !== undefined && isTest(provider),
      };
    }),
  });
}

const input = z
  .object({ methods: z.array(z.enum(METHODS)).max(METHODS.length) })
  .strict();

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { methods } = parse(input, req.body);
  await setMethods(req.scope, who(req).shop, methods);
  res.sendStatus(204);
}
