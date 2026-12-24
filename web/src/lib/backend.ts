import "server-only";

const url = process.env.BACKEND_URL ?? "http://backend:9000";

type Method = "GET" | "POST" | "DELETE";
type Options = {
  /** Sent as JSON, unless it is a form with files. */
  body?: unknown;
  token?: string;
  /** The shop a vendor request is about. */
  shop?: string;
};
export type Answer<T> =
  { ok: true; data: T } | { ok: false; status: number; message: string };

/** Throws when the backend can't be reached. An answer it doesn't like comes back as `ok: false`. */
async function send<T>(
  method: Method,
  path: string,
  { body, token, shop }: Options,
  extra?: Record<string, string>,
): Promise<Answer<T>> {
  const isForm = body instanceof FormData;
  const response = await fetch(new URL(path, url), {
    method,
    cache: "no-store",
    headers: {
      // For a form, fetch writes its own, with the boundary between the files.
      ...(!isForm && { "content-type": "application/json" }),
      ...(token && { authorization: `Bearer ${token}` }),
      ...(shop && { "x-seller-id": shop }),
      ...extra,
    },
    body: isForm || body === undefined ? body : JSON.stringify(body),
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

export const getPhoto = (file: string) =>
  fetch(`${url}/photos/${encodeURIComponent(file)}`, { cache: "no-store" });
