import { backend } from "@/lib/backend";
import { PHOTO_TYPES } from "@/lib/goods";
import { findOwnShop } from "@/lib/own-shop";

const LARGEST = 4 * 1024 * 1024;

/** Takes one photo from the browser, which has already made it smaller, and passes it on for the vendor. */
export async function POST(request: Request) {
  const own = await findOwnShop();
  if (!own) return new Response(null, { status: 401 });
  const type = request.headers.get("content-type") ?? "";
  const size = Number(request.headers.get("content-length"));
  if (!PHOTO_TYPES.includes(type)) return new Response(null, { status: 415 });
  if (!size || size > LARGEST) return new Response(null, { status: 413 });

  const photo = await request.arrayBuffer();
  if (photo.byteLength > LARGEST) return new Response(null, { status: 413 });
  const form = new FormData();
  // The name decides its type later, so it doesn't come from the vendor.
  const name = `photo.${type.slice("image/".length)}`;
  form.append("files", new Blob([photo], { type }), name);
  const answer = await backend.post<{ files: { url: string }[] }>(
    own.at === "/vendor" ? "/vendor/uploads" : "/admin/uploads",
    { ...own.as, body: form },
  );
  const url = answer.ok && answer.data.files[0]?.url;
  return url
    ? Response.json({ url })
    : new Response(null, { status: answer.ok ? 502 : answer.status });
}
