import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { readFile } from "../../../../lib/read-body";
import { keepPhoto } from "../../../../lib/returns";

/** Takes a photo of what is wrong, as it is. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const file = await readFile(req);
  if (!file)
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "This photo is larger than 4 MB.");
  res.status(201).json({ url: await keepPhoto(req.scope, file) });
}
