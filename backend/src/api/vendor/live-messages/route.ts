import type { MedusaResponse } from "@medusajs/framework/http";
import { stayInTouch } from "../../../lib/live";
import { type VendorRequest, who } from "../../../lib/vendor-request";

export const GET = (req: VendorRequest, res: MedusaResponse) =>
  stayInTouch(req, res, who(req).shop);
