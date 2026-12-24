import { getPhoto } from "@/lib/backend";

const TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "model/gltf-binary",
];

type Context = { params: Promise<{ file: string }> };

/** Hands out photos and 3D files of products. Anything else a vendor uploads must never open as a page of our site. */
export async function GET(_request: Request, { params }: Context) {
  const photo = await getPhoto((await params).file);
  const type = photo.headers.get("content-type") ?? "";
  if (!photo.ok || !TYPES.includes(type)) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(photo.body, {
    headers: {
      "content-type": type,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      // Every upload gets a new name. s-maxage lets Vercel keep a copy, so the backend can sleep.
      "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
    },
  });
}
