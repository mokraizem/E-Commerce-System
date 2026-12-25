import type { MedusaRequest } from "@medusajs/framework/http";

/** Vercel refuses requests over 4.5 MB. */
export const LARGEST = 4 * 1024 * 1024;

/** A file that comes as it is, or nothing when it is too large. */
export async function readFile(req: MedusaRequest) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    // The rest of a file that is too large is read, but not kept.
    if (size <= LARGEST) parts.push(part);
  }
  return size > LARGEST ? undefined : Buffer.concat(parts);
}
