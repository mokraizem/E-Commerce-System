import type { MedusaResponse } from "@medusajs/framework/http";
import { message, openTalk, writeNote } from "../../../../lib/messages";
import { parse, type VendorRequest, who } from "../../../../lib/vendor-request";

export async function GET(req: VendorRequest, res: MedusaResponse) {
  const { shop } = who(req);
  res.json({ talk: await openTalk(req.scope, "shop", shop, req.params.customer!) });
}

export async function POST(req: VendorRequest, res: MedusaResponse) {
  const { shop } = who(req);
  await writeNote(req.scope, "shop", shop, req.params.customer!, parse(message, req.body));
  res.sendStatus(204);
}
