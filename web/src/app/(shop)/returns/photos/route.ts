import { backend } from "@/lib/backend";
import { LARGEST_FILE, PHOTO_TYPES } from "@/lib/goods";
import { tokenFor } from "@/lib/session";

/** Takes a photo of what is wrong with something, and passes it on for the customer. */
export async function POST(request: Request) {
  const token = await tokenFor("customer");
  if (!token) return new Response(null, { status: 401 });
  const type = request.headers.get("content-type") ?? "";
  const size = Number(request.headers.get("content-length"));
  if (!PHOTO_TYPES.includes(type)) return new Response(null, { status: 415 });
  if (!size || size > LARGEST_FILE) return new Response(null, { status: 413 });
  const photo = await request.arrayBuffer();
  if (photo.byteLength > LARGEST_FILE)
    return new Response(null, { status: 413 });
  const answer = await backend.post<{ url: string }>(
    "/storefront/returns/photos",
    { token, body: new Blob([photo], { type }) },
  );
  return answer.ok
    ? Response.json(answer.data)
    : new Response(null, { status: answer.status });
}
