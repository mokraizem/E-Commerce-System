import { randomUUID } from "node:crypto";
import { type APIRequestContext, expect, type Page } from "@playwright/test";

// Opens a shop and fills it without the pages, for tests about what comes after.
export const api = process.env.API_URL ?? "http://browser-test-backend:9000";
export const password = "test-only-password";
const admin = "office@example.com";

export type OwnShop = {
  id: string;
  handle: string;
  token: string;
  email: string;
};

/** Sends something to the backend and expects it to be fine. */
export async function post(
  request: APIRequestContext,
  path: string,
  data: object,
  headers: Record<string, string> = {},
) {
  const answer = await request.post(api + path, { headers, data });
  expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
  return answer.json().catch(() => ({}));
}
export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

export async function storeKey(request: APIRequestContext) {
  const { publishable_key } = await (
    await request.get(`${api}/storefront`)
  ).json();
  return { "x-publishable-api-key": publishable_key as string };
}

export async function openShop(
  request: APIRequestContext,
  email: string,
  name: string,
): Promise<OwnShop> {
  const fresh = await post(request, "/auth/member/emailpass/register", {
    email,
    password,
  });
  const { seller } = await post(
    request,
    "/vendor/sellers",
    {
      name,
      email,
      member_email: email,
      currency_code: "ils",
      metadata: { awning: "kiln", sells: ["Kitchen", "Desk"] },
    },
    bearer(fresh.token),
  );
  await post(
    request,
    `/admin/sellers/${seller.id}/approve`,
    {},
    bearer(await signInOffice(request)),
  );
  const { token } = await post(request, "/auth/member/emailpass", {
    email,
    password,
  });
  return { id: seller.id, handle: seller.handle, token, email };
}

/** Makes a customer and returns their token. */
export async function openAccount(
  request: APIRequestContext,
  email: string,
  name: string,
): Promise<string> {
  const account = { email, password };
  const fresh = await post(
    request,
    "/auth/customer/emailpass/register",
    account,
  );
  await post(
    request,
    "/store/customers",
    { email, first_name: name },
    { ...(await storeKey(request)), ...bearer(fresh.token) },
  );
  return (await post(request, "/auth/customer/emailpass", account)).token;
}

export const signInOffice = async (request: APIRequestContext) =>
  (await post(request, "/auth/user/emailpass", { email: admin, password }))
    .token as string;

/** Buys things that `sell` made. */
export const order = (
  request: APIRequestContext,
  customer: Record<string, string>,
  items: { offer: string; count: number }[],
  method = "card",
) =>
  request.post(`${api}/storefront/checkout`, {
    headers: customer,
    data: {
      key: randomUUID(),
      items: items.filter((i) => i.count),
      total: items.reduce((sum, i) => sum + i.count, 0) * 20 + 5,
      method,
      address: {
        name: "Sam de Vries",
        street: "1 Test Street",
        city: "Springfield",
        postcode: "10001",
        country: "ps",
      },
    },
  });

/** Signs someone in on the site. */
export const enter = (
  page: Page,
  shop: { token: string; email: string },
  url = "",
) =>
  page.context().addCookies([
    {
      name: "session",
      value: encodeURIComponent(
        JSON.stringify({ token: shop.token, email: shop.email, name: "" }),
      ),
      url,
    },
  ]);

/** One grey pixel. */
const photo = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** Puts products in the shop, five of each for ₪20. Returns the ids in the same order. */
export async function sell(
  request: APIRequestContext,
  shop: OwnShop,
  names: string[],
) {
  const headers = { ...bearer(shop.token), "x-seller-id": shop.id };
  const sent = await request.post(`${api}/vendor/uploads`, {
    headers,
    multipart: {
      files: { name: "a.png", mimeType: "image/png", buffer: photo },
    },
  });
  const { url } = (await sent.json()).files[0];
  const found = await request.get(`${api}/store/product-categories`, {
    headers: await storeKey(request),
  });
  const category = (await found.json()).product_categories[0].id;
  const ids: string[] = [];
  // The newest comes first, so the last name goes in first.
  for (const name of names.toReversed()) {
    const { goods } = await post(
      request,
      "/vendor/goods",
      {
        name,
        about: "",
        price: 20,
        stock: 5,
        category,
        photos: [url],
        width: null,
        height: null,
        cutout: false,
        hidden: false,
        delivery: { fee: 5, packs: 1, arrives: 3 },
      },
      headers,
    );
    ids.unshift(goods.id);
  }
  return ids;
}
