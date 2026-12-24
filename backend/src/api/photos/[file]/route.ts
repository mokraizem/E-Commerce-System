import { extname } from "node:path";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".glb": "model/gltf-binary",
};

/** A photo or 3D file from wherever uploads are kept: the disk on your own computer, or the online storage. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const type = TYPES[extname(req.params.file).toLowerCase()];
  if (!type) return res.sendStatus(404);
  try {
    const photo = await req.scope.resolve(Modules.FILE).getAsBuffer(req.params.file);
    res.type(type).send(photo);
  } catch (error) {
    if (error.code !== "ENOENT" && error.name !== "NoSuchKey") throw error;
    res.sendStatus(404);
  }
}
