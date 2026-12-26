import { stream } from "@/lib/backend";
import { findOwnShop } from "@/lib/own-shop";
import { tokenFor } from "@/lib/session";

/** The backend ends it a little before this many seconds. The page calls again by itself. */
export const maxDuration = 300;

/** Says when a message comes in, for as long as the page is open. `side` is "customer" or "shop". */
export async function GET(
  request: Request,
  { params }: RouteContext<"/live/[side]">,
) {
  const { side } = await params;
  const from = side === "shop" ? await shop() : await customer();
  if (!from) return new Response(null, { status: 401 });
  const answer = await stream(from.path, from.as, request.signal);
  return answer.ok
    ? new Response(answer.body, {
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache, no-transform",
        },
      })
    : new Response(null, { status: 502 });
}

async function customer() {
  const token = await tokenFor("customer");
  return token && { path: "/storefront/live-messages", as: { token } };
}

async function shop() {
  const own = await findOwnShop();
  return own && { path: `${own.at}/live-messages`, as: own.as };
}
