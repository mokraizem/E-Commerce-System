import "server-only";
import { backend } from "./backend";
import type { MarketCash } from "./cash";
import { photoPath } from "./goods";
import type {
  Admins,
  Category,
  Customer,
  CustomerQuery,
  Dispute,
  LogLine,
  LogQuery,
  MarketMethod,
  Order,
  OrderQuery,
  Page,
  Product,
  ProductQuery,
  ShopQuery,
} from "./office-types";
import { tokenFor, toShop, type VendorShop } from "./session";

/** Reads for an admin only. The backend checks that again. */
async function read<T>(path: string, query: Record<string, unknown> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    for (const one of [value].flat())
      if (one !== undefined && one !== "") params.append(key, String(one));
  const answer = await backend.get<T>(`${path}?${params}`, {
    token: await tokenFor("admin"),
  });
  if (!answer.ok) throw new Error(`${path}: ${answer.message}`);
  return answer.data;
}

type SellerAnswer = Parameters<typeof toShop>[0] & {
  email: string;
  created_at: string;
};

const statuses = {
  open: "open",
  paused: "suspended",
  waiting: "pending_approval",
} as const;

export async function findShops(
  { words, status, sort }: ShopQuery,
  limit: number,
): Promise<Page<VendorShop & { email: string; since: string }>> {
  const data = await read<{ sellers: SellerAnswer[]; count: number }>(
    "/admin/sellers",
    {
      q: words,
      status: status && statuses[status],
      order: sort === "name" ? "name" : "-created_at",
      limit,
    },
  );
  return {
    count: data.count,
    items: data.sellers.map((seller) => ({
      ...toShop(seller),
      email: seller.email,
      since: seller.created_at,
    })),
  };
}

/** The oldest application first. */
export async function getWaiting() {
  const data = await read<{ sellers: SellerAnswer[] }>("/admin/sellers", {
    status: "pending_approval",
    order: "created_at",
    limit: 100,
  });
  return data.sellers.map(toShop).filter((shop) => shop.status === "waiting");
}

type Hold = {
  kind: "customer" | "product";
  subject_id: string;
  reason: string;
};

async function getHolds(kind: Hold["kind"]) {
  const { holds } = await read<{ holds: Hold[] }>("/admin/holds");
  return new Map(
    holds.filter((h) => h.kind === kind).map((h) => [h.subject_id, h.reason]),
  );
}

type ProductAnswer = {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  thumbnail: string | null;
  status: string;
  variants: {
    title: string;
    offers?: {
      id: string;
      seller: { id: string; name: string };
      metadata: { trashed?: boolean } | null;
      prices: { amount: number }[];
    }[];
  }[];
};

export async function findProducts(
  { words, shop, hidden }: ProductQuery,
  limit: number,
): Promise<Page<Product>> {
  const holds = await getHolds("product");
  if (hidden && !holds.size) return { items: [], count: 0 };
  const data = await read<{ products: ProductAnswer[]; count: number }>(
    "/admin/products",
    {
      q: words,
      seller_id: shop?.id,
      "id[]": hidden ? [...holds.keys()] : undefined,
      order: "-created_at",
      limit,
      fields:
        "id,title,subtitle,description,thumbnail,status,variants.title,variants.offers.id,variants.offers.metadata",
    },
  );
  return {
    count: data.count,
    items: data.products.map((product) => ({
      removed: product.variants.some((variant) =>
        variant.offers?.some((offer) => offer.metadata?.trashed),
      ),
      id: product.id,
      name: product.title,
      caption: product.subtitle ?? "",
      about: product.description ?? "",
      image: product.thumbnail ? new URL(product.thumbnail).pathname : "",
      onSale: product.status === "published",
      hidden: holds.get(product.id),
      offers: product.variants.flatMap((variant) =>
        (variant.offers ?? []).map((offer) => ({
          id: offer.id,
          shop: offer.seller.name,
          finish: product.variants.length > 1 ? variant.title : "",
          price: offer.prices[0]?.amount ?? 0,
        })),
      ),
    })),
  };
}

type CustomerAnswer = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
};

export async function findCustomers(
  { words, blocked }: CustomerQuery,
  limit: number,
): Promise<Page<Customer>> {
  const holds = await getHolds("customer");
  if (blocked && !holds.size) return { items: [], count: 0 };
  const data = await read<{ customers: CustomerAnswer[]; count: number }>(
    "/admin/customers",
    {
      q: words,
      has_account: true,
      "id[]": blocked ? [...holds.keys()] : undefined,
      order: "-created_at",
      limit,
    },
  );
  return {
    count: data.count,
    items: data.customers.map((customer) => ({
      id: customer.id,
      name: [customer.first_name, customer.last_name].filter(Boolean).join(" "),
      email: customer.email,
      since: customer.created_at,
      blocked: holds.get(customer.id),
    })),
  };
}

type OrderAnswer = Omit<Order, "items"> & {
  items: (Omit<Order["items"][number], "image"> & {
    thumbnail: string | null;
  })[];
};

export async function findOrders(
  { words, state, customer }: OrderQuery,
  limit: number,
): Promise<Page<Order>> {
  const data = await read<{ orders: OrderAnswer[]; count: number }>(
    "/admin/parcels",
    { q: words, state, customer_id: customer?.id, limit },
  );
  return {
    count: data.count,
    items: data.orders.map((order) => ({
      ...order,
      items: order.items.map(({ thumbnail, ...item }) => ({
        ...item,
        image: photoPath(thumbnail ?? ""),
      })),
    })),
  };
}

type DisputeAnswer = Omit<Dispute, "items"> & {
  items: (Omit<Dispute["items"][number], "image" | "photo"> & {
    thumbnail: string | null;
    photo: string | null;
  })[];
};

/** Where a shop and a customer don't agree, the oldest first. */
export async function getProblems(): Promise<Dispute[]> {
  const { problems } = await read<{ problems: DisputeAnswer[] }>(
    "/admin/problems",
  );
  return problems.map((problem) => ({
    ...problem,
    items: problem.items.map(({ thumbnail, photo, ...item }) => ({
      ...item,
      image: photoPath(thumbnail ?? ""),
      photo: photoPath(photo ?? ""),
    })),
  }));
}

export const getCash = () => read<MarketCash>("/admin/cash");

export const getMarketMethods = async () =>
  (await read<{ methods: MarketMethod[] }>("/admin/payment-methods")).methods;

export async function getAdmins(): Promise<Admins> {
  type Row = { id: string; email: string; created_at: string };
  type Invite = Row & { token: string; accepted: boolean; expires_at: string };
  const [{ user }, { users }, { invites }] = await Promise.all([
    read<{ user: Row }>("/admin/users/me"),
    read<{ users: Row[] }>("/admin/users", { order: "created_at", limit: 100 }),
    read<{ invites: Invite[] }>("/admin/invites", { limit: 100 }),
  ]);
  return {
    me: user.id,
    admins: users.map(({ id, email, created_at }) => ({
      id,
      email,
      since: created_at,
    })),
    invites: invites
      .filter((invite) => !invite.accepted)
      .map(({ id, email, token, expires_at }) => ({
        id,
        email,
        token,
        until: expires_at,
      })),
  };
}

export type Rate = {
  id: string;
  value: number;
  is_default: boolean;
  rules: { reference: string; reference_id: string }[];
};

export const getRates = async () =>
  (
    await read<{ commission_rates: Rate[] }>("/admin/commission-rates", {
      limit: 200,
    })
  ).commission_rates;

/** The rate that belongs to one category and nothing else. */
export const rateOf = (rates: Rate[], category: string) =>
  rates.find(
    ({ rules }) =>
      rules.length === 1 &&
      rules[0].reference === "product_category" &&
      rules[0].reference_id === category,
  );

export async function getCommission() {
  const [rates, { product_categories }] = await Promise.all([
    getRates(),
    read<{
      product_categories: { id: string; name: string; is_active: boolean }[];
    }>("/admin/product-categories", {
      order: "rank",
      parent_category_id: "null",
      limit: 200,
    }),
  ]);
  return {
    usual: rates.find((rate) => rate.is_default)?.value ?? 0,
    categories: product_categories.map<Category>(({ id, name, is_active }) => ({
      id,
      name,
      shown: is_active,
      rate: rateOf(rates, id)?.value,
    })),
  };
}

export async function getLog(
  { subject }: LogQuery,
  limit: number,
): Promise<Page<LogLine>> {
  const data = await read<{
    actions: (Omit<LogLine, "at" | "subjectId"> & {
      subject_id: string | null;
      created_at: string;
    })[];
    count: number;
  }>("/admin/actions", { subject_id: subject?.id, limit });
  return {
    count: data.count,
    items: data.actions.map(({ subject_id, created_at, ...line }) => ({
      ...line,
      subjectId: subject_id ?? undefined,
      at: created_at,
    })),
  };
}
