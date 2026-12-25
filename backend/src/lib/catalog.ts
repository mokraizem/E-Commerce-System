import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

export type CatalogFilter = {
  /** Words from the name, the caption or the description. */
  q?: string;
  /** The handle of a category. */
  category?: string;
  /** Handles or ids of shops. With them, every shop's own price counts. Without, a product appears once, with its lowest price. */
  shops?: string[];
  handles?: string[];
  max?: number;
  sort: "mix" | "shop" | "low" | "high" | "fast";
  /** The same seed gives the same random order, so the next page of products goes on where the last one ended. */
  seed?: string;
  limit: number;
  offset: number;
};

export type Offer = {
  id: string;
  seller_id: string;
  variant_id: string;
  /** Centimetres and more, written by the vendor. */
  metadata: Record<string, unknown> | null;
  handle: string;
  title: string;
  /** The caption. */
  subtitle: string | null;
  thumbnail: string | null;
  /** The finish, for products that come in several. */
  finish: string | null;
  price: number;
  condition: { code: string; label: string };
  in_stock: boolean;
  /** How many can be bought. Nothing when the shop doesn't count them. */
  stock: number | null;
};

const COLUMNS = `
  o.id, o.seller_id, o.variant_id, o.metadata, o.created_at, p.handle, p.title, p.subtitle,
  coalesce(v.thumbnail, p.thumbnail) as thumbnail, v.variant_rank,
  case when (select count(*) from product_variant x where x.product_id = p.id and x.deleted_at is null) > 1
    then v.title end as finish,
  c.price, coalesce(k.code, 'new') as condition_code, coalesce(k.label, 'New') as condition_label,
  not o.manage_inventory or o.allow_backorder or coalesce(i.stock, 0) > 0 as in_stock,
  case when o.manage_inventory and not o.allow_backorder then coalesce(i.stock, 0) end as stock,
  coalesce(s.metadata->'closed' = 'true'::jsonb, false) as is_closed, s.created_at as shop_opened,
  case when jsonb_typeof(o.metadata->'place') = 'number' then (o.metadata->>'place')::int end as place_in_shop,
  case when jsonb_typeof(s.metadata->'arrives') = 'number' then (s.metadata->>'arrives')::numeric end as arrives`;

// Only shops that customers may see, and only products that are on sale.
const ON_SALE = `
  from offer o
  join seller s on s.id = o.seller_id and s.deleted_at is null and s.status = 'open'
    and ((s.closed_from is null and s.closed_to is null) or s.closed_from > now() or s.closed_to <= now())
  join product p on p.id = o.product_id and p.deleted_at is null and p.status = 'published'
  join product_variant v on v.id = o.variant_id and v.deleted_at is null
  left join offer_condition k on k.id = o.condition_id and k.deleted_at is null
  join lateral (
    select min(pr.amount) as price
    from offer_offer_pricing_price op
    join price pr on pr.id = op.price_id and pr.deleted_at is null
    where op.offer_id = o.id and op.deleted_at is null
  ) c on c.price is not null
  left join lateral (
    select min(part.stock) as stock from (
      select floor(coalesce(sum(l.stocked_quantity - l.reserved_quantity), 0) / max(oi.required_quantity)) as stock
      from offer_inventory_item oi
      left join inventory_level l on l.inventory_item_id = oi.inventory_item_id and l.deleted_at is null
      where oi.offer_id = o.id and oi.deleted_at is null
      group by oi.inventory_item_id
    ) part
  ) i on true
  where o.deleted_at is null`;

const ORDER = {
  mix: "md5(product_id || :seed), id",
  shop: "shop_opened desc, seller_id, place_in_shop nulls last, created_at desc, id",
  low: "price, created_at, id",
  high: "price desc, created_at, id",
  fast: "arrives nulls last, price, id",
};

type Row = Omit<Offer, "price" | "condition" | "stock"> & {
  price: string;
  stock: string | null;
  condition_code: string;
  condition_label: string;
};

const toOffer = (row: Row): Offer => ({
  id: row.id,
  seller_id: row.seller_id,
  variant_id: row.variant_id,
  metadata: row.metadata,
  handle: row.handle,
  title: row.title,
  subtitle: row.subtitle,
  thumbnail: row.thumbnail,
  finish: row.finish,
  price: Number(row.price),
  condition: { code: row.condition_code, label: row.condition_label },
  in_stock: row.in_stock,
  stock: row.stock === null ? null : Number(row.stock),
});

/** What is on sale. The store API can't sort by price or filter by category across shops, so this asks the database. */
export async function listCatalog(
  container: MedusaContainer,
  filter: CatalogFilter,
) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const where: string[] = [];
  const values: Record<string, unknown> = {
    limit: filter.limit,
    offset: filter.offset,
    seed: filter.seed ?? "",
  };
  if (filter.q) {
    where.push("(p.title ilike :words or p.subtitle ilike :words or p.description ilike :words)");
    values.words = `%${filter.q.replace(/[\\%_]/g, "\\$&")}%`;
  }
  if (filter.category) {
    where.push(`exists (
      select 1 from product_category_product l
      join product_category pc on pc.id = l.product_category_id and pc.deleted_at is null
      where l.product_id = p.id and pc.handle = :category and pc.is_active)`);
    values.category = filter.category;
  }
  if (filter.shops?.length) {
    where.push("(s.handle = any(:shops) or s.id = any(:shops))");
    values.shops = filter.shops;
  }
  if (filter.handles?.length) {
    where.push("p.handle = any(:handles)");
    values.handles = filter.handles;
  }
  // Something you can buy goes before something that is sold out, and new goes before used.
  const once = filter.shops?.length ? "product_id, seller_id" : "product_id";
  const isShown = filter.max === undefined ? "" : "where price <= :max";
  if (filter.max !== undefined) values.max = filter.max;
  const { rows } = await db.raw(
    `with offers as (select o.product_id, ${COLUMNS} ${ON_SALE} ${where.map((w) => `and ${w}`).join(" ")}),
    ranked as (
      select *, row_number() over (
        partition by ${once}
        order by in_stock and not is_closed desc, condition_code <> 'new', price, variant_rank, created_at
      ) as place
      from offers
    ),
    products as (select * from ranked where place = 1),
    found as (select * from products ${isShown})
    select found.*, (select count(*) from found) as total from found
    order by ${ORDER[filter.sort]} limit :limit offset :offset`,
    values,
  );
  return {
    products: rows.map(toOffer) as Offer[],
    count: Number(rows[0]?.total ?? 0),
  };
}

/** Every shop's offer for one product, in every finish. */
export async function listOffers(container: MedusaContainer, product: string) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const { rows } = await db.raw(
    `select ${COLUMNS} ${ON_SALE} and p.id = :product order by v.variant_rank, c.price, o.id limit 500`,
    { product },
  );
  return rows.map(toOffer) as Offer[];
}

/** These offers as they are now. The ones that are no longer on sale are left out. */
export async function findOffers(container: MedusaContainer, ids: string[]) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const { rows } = await db.raw(`select ${COLUMNS} ${ON_SALE} and o.id = any(:ids)`, { ids });
  return rows.map(toOffer) as Offer[];
}

/** The shops behind these offers, with what a visitor may know about them. */
export async function listSellers(container: MedusaContainer, offers: Offer[]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller",
    fields: ["id", "name", "handle", "description", "metadata"],
    filters: { id: [...new Set(offers.map((o) => o.seller_id))] },
  });
  return data;
}

/** The finish of something that was sold. A product with one variant has a placeholder instead. */
export const finishOf = (variant?: string | null) =>
  variant && !["Default", "One size"].includes(variant) ? variant : null;
