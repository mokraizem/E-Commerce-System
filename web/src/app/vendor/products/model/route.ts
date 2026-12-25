import { backend } from "@/lib/backend";
import { LARGEST_FILE } from "@/lib/goods";
import { findOwnShop } from "@/lib/own-shop";

/** Passes a 3D file on for the vendor. The backend looks inside and says what is wrong with it. */
export async function POST(request: Request) {
  const own = await findOwnShop();
  if (!own) return new Response(null, { status: 401 });
  const size = Number(request.headers.get("content-length"));
  if (!size || size > LARGEST_FILE) return new Response(null, { status: 413 });
  const answer = await backend.post<{ url: string }>(`${own.at}/models`, {
    ...own.as,
    body: new Blob([await request.arrayBuffer()], {
      type: "model/gltf-binary",
    }),
  });
  if (answer.ok) return Response.json(answer.data);
  // Only an answer about the file itself is meant for the vendor.
  const error = answer.status === 400 ? answer.message : undefined;
  return Response.json({ error }, { status: answer.status });
}
