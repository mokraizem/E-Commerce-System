import type { MedusaResponse } from "@medusajs/framework/http";
import {
  addGoods,
  deliveryInput,
  findDelivery,
  goodsInput,
  listGoods,
  setDelivery,
} from "../../../lib/goods";
import { parse, type VendorRequest, who } from "../../../lib/vendor-request";

/** Everything in the shop, hidden things too, and what delivery costs. */
export async function GET(req: VendorRequest, res: MedusaResponse) {
  const { shop } = who(req);
  const [goods, delivery] = await Promise.all([
    listGoods(req.scope, shop),
    findDelivery(req.scope, shop),
  ]);
  res.json({ goods, delivery: delivery.isReady ? delivery.terms : null });
}

const input = goodsInput.extend({
  /** Needed with the first product. It counts for the whole shop. */
  delivery: deliveryInput.optional(),
});

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  const { delivery, ...goods } = parse(input, req.body);
  if (delivery) await setDelivery(req.scope, shop, delivery);
  res.status(201).json({ goods: await addGoods(req.scope, shop, by, goods) });
}
