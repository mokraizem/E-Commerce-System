import { endSession } from "@/lib/session";

const home = () =>
  new Response(null, { status: 303, headers: { location: "/" } });

/** A plain address and not a server action, so a page from before a new version can still sign out. */
export async function POST(request: Request) {
  // Another site can't sign people out here.
  if (request.headers.get("sec-fetch-site") !== "cross-site")
    await endSession();
  return home();
}

export const GET = home;
