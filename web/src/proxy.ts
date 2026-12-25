import { type NextRequest, NextResponse } from "next/server";

/** An address like /shops/%E0%A4%A can't be read. Next answers it with a bare error, so it gets the 404 page here. */
export function proxy(request: NextRequest) {
  try {
    decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return NextResponse.rewrite(new URL("/not-a-page", request.url));
  }
}

export const config = { matcher: "/(.*%.*)" };
