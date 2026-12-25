import "server-only";

const url = process.env.BACKEND_URL ?? "http://backend:9000";

type Method = "GET" | "POST" | "DELETE";
type Options = {
  /** Sent as JSON, unless it is a file or a form with files. */
  body?: unknown;
  token?: string;
  /** The shop a vendor request is about. */
  shop?: string;
  /** The internet address of who is asking, for signing in. */
  visitor?: string;
};
export type Answer<T> =
  { ok: true; data: T } | { ok: false; status: number; message: string };

/** Throws when the backend can't be reached. An answer it doesn't like comes back as `ok: false`. */
async function send<T>(
  method: Method,
  path: string,
  { body, token, shop, visitor }: Options,
  extra?: Record<string, string>,
): Promise<Answer<T>> {
  const isFile = body instanceof FormData || body instanceof Blob;
  const response = await fetch(new URL(path, url), {
    method,
    cache: "no-store",
    headers: {
      // For files, fetch writes its own.
      ...(!isFile && { "content-type": "application/json" }),
      ...(token && { authorization: `Bearer ${token}` }),
      ...(shop && { "x-seller-id": shop }),
      ...(visitor && { "x-visitor": visitor }),
      ...extra,
    },
    body: isFile || body === undefined ? body : JSON.stringify(body),
  });
  const text = await response.text();
  const data = text.startsWith("{") ? JSON.parse(text) : undefined;
  return response.ok
    ? { ok: true, data }
    : { ok: false, status: response.status, message: data?.message ?? "" };
}

let storeKey: string | undefined;

async function storeHeaders() {
  if (!storeKey) {
    const answer = await send<{ publishable_key: string }>(
      "GET",
      "/storefront",
      {},
    );
    if (answer.ok) storeKey = answer.data.publishable_key;
  }
  return { "x-publishable-api-key": storeKey ?? "" };
}

async function call<T>(method: Method, path: string, options: Options = {}) {
  const extra = path.startsWith("/store/") ? await storeHeaders() : undefined;
  return send<T>(method, path, options, extra);
}

/** Every request to the backend goes through here, and only from the server. */
export const backend = {
  get: <T>(path: string, options?: Options) => call<T>("GET", path, options),
  post: <T>(path: string, options?: Options) => call<T>("POST", path, options),
  delete: <T>(path: string, options?: Options) =>
    call<T>("DELETE", path, options),
};

/** An answer that stays open. */
export const stream = (
  path: string,
  { token, shop }: Options,
  signal: AbortSignal,
) =>
  fetch(new URL(path, url), {
    cache: "no-store",
    signal,
    headers: {
      authorization: `Bearer ${token}`,
      ...(shop && { "x-seller-id": shop }),
    },
  });

export const getPhoto = (file: string) =>
  fetch(`${url}/photos/${encodeURIComponent(file)}`, { cache: "no-store" });
