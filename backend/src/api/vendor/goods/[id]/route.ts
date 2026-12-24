import type { MedusaResponse } from "@medusajs/framework/http";
import { changeGoods, deleteGoods, goodsInput } from "../../../../lib/goods";
import { parse, type VendorRequest, who } from "../../../../lib/vendor-request";

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  const input = parse(goodsInput.partial(), req.body);
  const goods = await changeGoods(req.scope, shop, by, req.params.id!, input);
  res.json({ goods });
}

export async function DELETE(req: VendorRequest, res: MedusaResponse) {
  const { shop, by } = who(req);
  const canReturn = await deleteGoods(req.scope, shop, by, req.params.id!);
  res.json({ can_return: canReturn });
}
