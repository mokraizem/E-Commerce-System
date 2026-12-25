import sharp from "sharp";
import { getPhoto } from "@/lib/backend";
import { WIDTHS } from "@/lib/picture";

const TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "model/gltf-binary",
];

type Context = { params: Promise<{ file: string }> };

/** Hands out photos and 3D files of products, photos also in a smaller width (`?w=400`). Anything else a vendor uploads must never open as a page of our site. */
export async function GET(request: Request, { params }: Context) {
  const photo = await getPhoto((await params).file);
  const type = photo.headers.get("content-type") ?? "";
  if (!photo.ok || !TYPES.includes(type)) {
    return new Response("Not found", { status: 404 });
  }
  const width = Number(new URL(request.url).searchParams.get("w"));
  const smaller =
    WIDTHS.includes(width) && type.startsWith("image/")
      ? await shrink(photo.clone(), width)
      : undefined;
  return new Response(smaller ?? photo.body, {
    headers: {
      "content-type": smaller ? "image/webp" : type,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      // Every upload gets a new name. s-maxage lets Vercel keep a copy, so the backend can sleep.
      "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
    },
  });
}

/** Nothing for a picture that can't be read. Then it goes out as it came in. */
const shrink = async (photo: Response, width: number) =>
  sharp(await photo.arrayBuffer())
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer()
    .then((data) => new Uint8Array(data))
    .catch(() => undefined);
