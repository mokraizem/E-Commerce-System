import type { MedusaResponse } from "@medusajs/framework/http";
import { checkModel, keepModel, tooLarge } from "../../../lib/models";
import { readFile } from "../../../lib/read-body";
import type { VendorRequest } from "../../../lib/vendor-request";

/** Takes the 3D file of a product, as it is. Mercur's own uploads only take pictures. */
export async function POST(req: VendorRequest, res: MedusaResponse) {
  const file = await readFile(req);
  if (!file) throw tooLarge();
  checkModel(file);
  res.status(201).json({ url: await keepModel(req.scope, file) });
}
