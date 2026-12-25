import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import {
  batchLinksWorkflow,
  createLocationFulfillmentSetWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  deleteProductsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductsWorkflow,
  updateShippingOptionsWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
  deleteOffersWorkflow,
  linkSellerRegionsWorkflow,
  updateOffersWorkflow,
  updateSellersWorkflow,
} from "@mercurjs/core/workflows";
import { addGoodsWorkflow } from "../workflows/add-goods";

const money = z.number().positive().max(1_000_000).multipleOf(0.01);
const days = z.number().int().min(0).max(90);
const size = z.number().min(0.5).max(1000).nullable();

export const deliveryInput = z
  .object({
    fee: z.number().min(0).max(10_000).multipleOf(0.01),
    packs: days,
    arrives: days,
  })
  .strict();

export const goodsInput = z
  .object({
    name: z.string().trim().min(1).max(60),
    /** One line under the name. Medusa calls it the subtitle. */
    caption: z.string().trim().max(90).optional(),
    about: z.string().trim().max(2000),
    price: money,
    stock: z.number().int().min(0).max(100_000),
    /** The id of a category. */
    category: z.string().max(100),
    /** What POST /vendor/uploads answered, the first one first. */
    photos: z.array(z.string().max(500)).min(1).max(8),
    /** What POST /vendor/models answered. Nothing takes the 3D file away. */
    model: z.string().max(500).nullable().optional(),
    width: size,
    height: size,
    /** The first photo has no background, so it can stand on the shelf at its true size. */
    cutout: z.boolean(),
    hidden: z.boolean(),
  })
  .strict();

export type GoodsInput = z.infer<typeof goodsInput>;
export type DeliveryInput = z.infer<typeof deliveryInput>;

type Metadata = Record<string, unknown>;
type OfferRow = {
  id: string;
  product_id: string;
  shipping_profile_id: string;
  metadata: Metadata | null;
  created_at: Date;
  prices: { id: string; amount: number; currency_code: string }[];
  inventory_items: {
    id: string;
    location_levels: {
      id: string;
      location_id: string;
      stocked_quantity: number;
      reserved_quantity: number;
    }[];
  }[];
  product_variant: { title: string; thumbnail: string | null };
  product: {
    title: string;
    subtitle: string | null;
    handle: string;
    description: string | null;
    status: string;
    metadata: Metadata | null;
    thumbnail: string | null;
    images: { url: string; rank: number }[];
    categories: { id: string }[];
    variants: { id: string }[];
  };
};

const notFound = () =>
  new MedusaError(MedusaError.Types.NOT_FOUND, "Your shop has no such product.");
const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

async function find<T>(
  scope: MedusaContainer,
  entity: string,
  fields: string[],
  filters: Record<string, unknown> = {},
): Promise<T[]> {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({ entity, fields, filters } as Parameters<
    typeof query.graph
  >[0]);
  return data as T[];
}

const OFFER = [
  "id",
  "product_id",
  "shipping_profile_id",
  "metadata",
  "created_at",
  "prices.id",
  "prices.amount",
  "prices.currency_code",
  "inventory_items.id",
  "inventory_items.location_levels.*",
  "product_variant.title",
  "product_variant.thumbnail",
  "product.title",
  "product.subtitle",
  "product.handle",
  "product.description",
  "product.status",
  "product.metadata",
  "product.thumbnail",
  "product.images.url",
  "product.images.rank",
  "product.categories.id",
  "product.variants.id",
];

async function findOffers(scope: MedusaContainer, shop: string, id?: string) {
  const offers = await find<OfferRow>(scope, "offer", OFFER, {
    seller_id: shop,
    ...(id && { id }),
  });
  // An admin can delete a product that shops still have offers for.
  return offers.filter((o) => o.product && o.product_variant);
}

/** Of these products, the ones that this shop wrote itself. */
async function ownProducts(scope: MedusaContainer, shop: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const added = await find<{ product_id: string }>(
    scope,
    "product_change_action",
    ["product_id"],
    {
      action: "PRODUCT_ADD",
      product_change: { created_by: shop },
      product_id: ids,
    },
  );
  return new Set(added.map((a) => a.product_id));
}

const levelsOf = (offer: OfferRow) =>
  offer.inventory_items.flatMap((item) => item.location_levels ?? []);
const isTrashed = (offer: OfferRow) => offer.metadata?.trashed === true;
const placeOf = (offer: OfferRow) =>
  typeof offer.metadata?.place === "number" ? offer.metadata.place : Infinity;

const show = (offer: OfferRow, own: Set<string>) => {
  const { product, product_variant: variant, metadata } = offer;
  return {
    id: offer.id,
    handle: product.handle,
    name: product.title,
    finish: product.variants.length > 1 ? variant.title : null,
    caption: product.subtitle ?? "",
    about: product.description ?? "",
    price: offer.prices[0]?.amount ?? 0,
    stock: levelsOf(offer).reduce(
      (sum, level) => sum + level.stocked_quantity - level.reserved_quantity,
      0,
    ),
    category: product.categories[0]?.id ?? null,
    photos: [...product.images]
      .sort((a, b) => a.rank - b.rank)
      .map(({ url }) => url),
    model: product.metadata?.model ? String(product.metadata.model) : null,
    thumbnail: variant.thumbnail ?? product.thumbnail,
    width: metadata?.width ?? null,
    height: metadata?.height ?? null,
    cutout: metadata?.cutout === true,
    hidden: product.status !== ProductStatus.PUBLISHED,
    /** Another shop wrote it. This one can only change its own price and stock. */
    borrowed: !own.has(offer.product_id),
  };
};

export async function listGoods(scope: MedusaContainer, shop: string) {
  const offers = (await findOffers(scope, shop)).filter((o) => !isTrashed(o));
  const own = await ownProducts(
    scope,
    shop,
    offers.map((o) => o.product_id),
  );
  // The same order as in the shop: as the vendor put them, then the newest first.
  return offers
    .sort(
      (a, b) =>
        Math.sign(placeOf(a) - placeOf(b)) ||
        b.created_at.getTime() - a.created_at.getTime(),
    )
    .map((o) => show(o, own));
}

/** One offer of this shop, and whether the shop wrote the product and is the only one selling it. */
async function getOwn(scope: MedusaContainer, shop: string, id: string) {
  const [offer] = await findOffers(scope, shop, id);
  if (!offer) throw notFound();
  const [own, all] = await Promise.all([
    ownProducts(scope, shop, [offer.product_id]),
    find<{ seller_id: string }>(scope, "offer", ["seller_id"], {
      product_id: offer.product_id,
    }),
  ]);
  return {
    offer,
    own,
    isOwn: own.has(offer.product_id),
    isShared: all.some((o) => o.seller_id !== shop),
    offerCount: all.length,
  };
}

const setStatus = (scope: MedusaContainer, id: string, hidden: boolean) =>
  updateProductsWorkflow(scope).run({
    input: {
      selector: { id },
      update: {
        status: hidden ? ProductStatus.DRAFT : ProductStatus.PUBLISHED,
      },
    },
  });

const setMetadata = (
  scope: MedusaContainer,
  offers: { id: string; metadata: Metadata }[],
  by: string,
) => updateOffersWorkflow(scope).run({ input: { offers, updated_by: by } });

/** Only files that this market stores itself. Anything else would load from someone else's server. */
function checkFiles({ photos = [], model }: Partial<GoodsInput>) {
  const isOwn = (url: string) =>
    url.startsWith(`${process.env.SITE_URL}/media/`);
  const isModel = (url: string) => url.endsWith(".glb");
  if (
    !photos.every((url) => isOwn(url) && !isModel(url)) ||
    (model && !(isOwn(model) && isModel(model)))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Upload the photos and the 3D file first.",
    );
  }
}

async function checkCategory(scope: MedusaContainer, id: string) {
  const [category] = await find(scope, "product_category", ["id"], {
    id,
    is_active: true,
  });
  if (!category) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "There is no such category.",
    );
  }
}

async function newHandle(scope: MedusaContainer, name: string) {
  const plain = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const [taken] = plain
    ? await find(scope, "product", ["id"], { handle: plain })
    : [true];
  const end = Math.random().toString(36).slice(2, 8);
  return taken ? `${plain || "product"}-${end}` : plain;
}

export async function addGoods(
  scope: MedusaContainer,
  shop: string,
  by: string,
  input: GoodsInput,
) {
  checkFiles(input);
  await checkCategory(scope, input.category);
  const place = await findDelivery(scope, shop);
  if (!place.isReady) {
    throw refuse("Say what delivery costs before you add a product.");
  }
  const [channel] = await find<{ id: string }>(scope, "sales_channel", ["id"]);
  const handle = await newHandle(scope, input.name);
  const { width, height, cutout } = input;
  const { result } = await addGoodsWorkflow(scope).run({
    input: {
      shop,
      by,
      channel: channel!.id,
      location: place.location!,
      profile: place.profile!,
      currency_code: place.currency_code,
      price: input.price,
      stock: input.stock,
      metadata: { width, height, cutout },
      product: {
        title: input.name,
        subtitle: input.caption,
        handle,
        description: input.about,
        status: input.hidden ? ProductStatus.DRAFT : ProductStatus.PUBLISHED,
        thumbnail: input.photos[0],
        images: input.photos.map((url) => ({ url })),
        categories: [{ id: input.category }],
        ...(input.model && { metadata: { model: input.model } }),
      },
    },
  });
  await emptyTrash(scope, shop);
  return showOne(scope, shop, result.id);
}

async function showOne(scope: MedusaContainer, shop: string, id: string) {
  const { offer, own } = await getOwn(scope, shop, id);
  return show(offer, own);
}

export async function changeGoods(
  scope: MedusaContainer,
  shop: string,
  by: string,
  id: string,
  input: Partial<GoodsInput>,
) {
  const { offer, isOwn, isShared } = await getOwn(scope, shop, id);
  if (isTrashed(offer)) throw notFound();
  const { price, stock, width, height, cutout, hidden, ...words } = input;
  const { name, caption, about, category, photos, model } = words;
  if (!isOwn && Object.values(words).some((v) => v !== undefined)) {
    throw refuse("Another shop wrote this. You can change its price and stock.");
  }
  if (hidden !== undefined && (!isOwn || isShared)) {
    throw refuse(
      "Other shops sell this too, so it can't be hidden. Set the stock to 0 instead.",
    );
  }
  checkFiles(words);
  if (category) await checkCategory(scope, category);

  if (price !== undefined || width !== undefined || height !== undefined || cutout !== undefined) {
    const [old] = offer.prices;
    const set = Object.fromEntries(
      Object.entries({ width, height, cutout }).filter(([, v]) => v !== undefined),
    );
    await updateOffersWorkflow(scope).run({
      input: {
        offers: [
          {
            id,
            metadata: { ...offer.metadata, ...set },
            prices:
              price === undefined || !old
                ? undefined
                : [
                    {
                      id: old.id,
                      amount: price,
                      currency_code: old.currency_code,
                    },
                  ],
          },
        ],
        updated_by: by,
      },
    });
  }
  if (stock !== undefined) {
    const item = offer.inventory_items[0];
    const level = item?.location_levels[0];
    if (!item || !level) throw refuse("This product has no stock to change.");
    await updateInventoryLevelsWorkflow(scope).run({
      input: {
        updates: [
          {
            id: level.id,
            inventory_item_id: item.id,
            location_id: level.location_id,
            // Sold but not sent yet. They are still on the vendor's shelf.
            stocked_quantity: stock + level.reserved_quantity,
          },
        ],
      },
    });
  }
  if (hidden !== undefined || Object.values(words).some((v) => v !== undefined)) {
    await updateProductsWorkflow(scope).run({
      input: {
        selector: { id: offer.product_id },
        update: {
          ...(name && { title: name }),
          ...(caption !== undefined && { subtitle: caption }),
          ...(about !== undefined && { description: about }),
          ...(category && { category_ids: [category] }),
          ...(photos && {
            thumbnail: photos[0],
            images: photos.map((url) => ({ url })),
          }),
          // Medusa adds this to what is there, and an empty text takes it away.
          ...(model !== undefined && { metadata: { model: model ?? "" } }),
          ...(hidden !== undefined && {
            status: hidden ? ProductStatus.DRAFT : ProductStatus.PUBLISHED,
          }),
        },
      },
    });
  }
  return showOne(scope, shop, id);
}

/** Really removes an offer, and its product when nobody else sells it. */
async function remove(scope: MedusaContainer, shop: string, id: string) {
  const { offer, isOwn, offerCount } = await getOwn(scope, shop, id);
  await deleteOffersWorkflow(scope).run({ input: { ids: [id] } });
  if (isOwn && offerCount === 1) {
    await deleteProductsWorkflow(scope).run({
      input: { ids: [offer.product_id] },
    });
  }
}

async function emptyTrash(scope: MedusaContainer, shop: string, keep?: string) {
  const offers = await findOffers(scope, shop);
  for (const { id } of offers.filter((o) => isTrashed(o) && o.id !== keep)) {
    await remove(scope, shop, id);
  }
}

/** The last thing a shop deletes can be brought back. Returns whether this one can. */
export async function deleteGoods(
  scope: MedusaContainer,
  shop: string,
  by: string,
  id: string,
) {
  const { offer, isOwn, offerCount } = await getOwn(scope, shop, id);
  const canReturn = isOwn && offerCount === 1;
  if (canReturn) {
    const hidden = offer.product.status !== ProductStatus.PUBLISHED;
    await setStatus(scope, offer.product_id, true);
    await setMetadata(
      scope,
      [{ id, metadata: { ...offer.metadata, trashed: true, hidden } }],
      by,
    );
  } else {
    await remove(scope, shop, id);
  }
  await emptyTrash(scope, shop, id);
  return canReturn;
}

export async function restoreGoods(
  scope: MedusaContainer,
  shop: string,
  by: string,
  id: string,
) {
  const { offer } = await getOwn(scope, shop, id);
  if (!isTrashed(offer)) return;
  // Metadata is merged, so a key that is left out would stay.
  const metadata = { ...offer.metadata, trashed: false };
  await setMetadata(scope, [{ id, metadata }], by);
  if (offer.metadata?.hidden !== true) await setStatus(scope, offer.product_id, false);
}

/** The order in which customers see the shop's goods. */
export async function orderGoods(
  scope: MedusaContainer,
  shop: string,
  by: string,
  ids: string[],
) {
  const offers = await findOffers(scope, shop);
  const moved = offers.flatMap((offer) => {
    const place = ids.indexOf(offer.id);
    return place < 0 || place === placeOf(offer)
      ? []
      : [{ id: offer.id, metadata: { ...offer.metadata, place } }];
  });
  if (moved.length) await setMetadata(scope, moved, by);
}

/** Where a shop's parcels leave from and what they cost. A new shop has nothing of this yet. */
export async function findDelivery(scope: MedusaContainer, shop: string) {
  const [[seller], locations, options, offers] = await Promise.all([
    find<{
      name: string;
      handle: string;
      currency_code: string;
      metadata: Metadata | null;
    }>(scope, "seller", ["name", "handle", "currency_code", "metadata"], {
      id: shop,
    }),
    find<{ stock_location_id: string }>(
      scope,
      "stock_location_seller",
      ["stock_location_id"],
      { seller_id: shop },
    ),
    find<{
      shipping_option: { id: string; shipping_profile_id: string } | null;
    }>(
      scope,
      "shipping_option_seller",
      ["shipping_option.id", "shipping_option.shipping_profile_id"],
      { seller_id: shop },
    ),
    find<{ shipping_profile_id: string }>(
      scope,
      "offer",
      ["shipping_profile_id"],
      { seller_id: shop },
    ),
  ]);
  if (!seller) throw notFound();
  const option = options.find((o) => o.shipping_option)?.shipping_option;
  const location = locations[0]?.stock_location_id;
  const profile = option?.shipping_profile_id ?? offers[0]?.shipping_profile_id;
  const { delivery: fee, packs, arrives } = seller.metadata ?? {};
  return {
    seller,
    currency_code: seller.currency_code,
    location,
    option: option?.id,
    profile,
    terms: { fee, packs, arrives },
    isReady: Boolean(
      location &&
        option &&
        [fee, packs, arrives].every((v) => typeof v === "number"),
    ),
  };
}

/** Sets or changes what delivery costs. Makes whatever is still missing for it. */
export async function setDelivery(
  scope: MedusaContainer,
  shop: string,
  { fee, packs, arrives }: DeliveryInput,
) {
  const found = await findDelivery(scope, shop);
  const { seller, currency_code } = found;
  let { location, profile } = found;
  const regions = await joinRegions(scope, shop, currency_code);

  if (!location) {
    const { result } = await createSellerStockLocationsWorkflow(scope).run({
      input: { seller_id: shop, locations: [{ name: seller.name }] },
    });
    location = result[0]!.id;
  }
  if (!profile) {
    const name = `Parcels from ${seller.handle}`;
    const [old] = await find<{ id: string }>(
      scope,
      "shipping_profile",
      ["id"],
      { name },
    );
    profile =
      old?.id ??
      (
        await createShippingProfilesWorkflow(scope).run({
          input: { data: [{ name, type: "default" }] },
        })
      ).result[0]!.id;
  }
  const prices = [{ currency_code, amount: fee }];
  if (found.option) {
    const [old] = await find<{ prices: { id: string; currency_code: string }[] }>(
      scope,
      "shipping_option",
      ["prices.id", "prices.currency_code"],
      { id: found.option },
    );
    const price = old?.prices.find((p) => p.currency_code === currency_code);
    await updateShippingOptionsWorkflow(scope).run({
      input: [
        {
          id: found.option,
          prices: [{ ...(price && { id: price.id }), amount: fee, currency_code }],
        },
      ],
    });
  } else {
    const service_zone_id = await makeZone(scope, regions, seller.handle, location);
    await createSellerShippingOptionsWorkflow(scope).run({
      input: {
        seller_id: shop,
        shipping_options: [
          {
            name: "Delivery",
            service_zone_id,
            shipping_profile_id: profile,
            provider_id: "manual_manual",
            price_type: "flat",
            type: {
              label: "Delivery",
              description: "By parcel",
              code: "delivery",
            },
            prices,
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
            ],
          },
        ],
      },
    });
  }
  // Last, because the shop counts as set up once these are there.
  await updateSellersWorkflow(scope).run({
    input: {
      selector: { id: shop },
      update: { metadata: { ...seller.metadata, delivery: fee, packs, arrives } },
    },
  });
}

/** A new shop belongs to no region yet, and without one it can't set prices. It joins all with its currency. */
async function joinRegions(
  scope: MedusaContainer,
  shop: string,
  currency_code: string,
) {
  const [regions, joined] = await Promise.all([
    find<{ id: string; countries: { iso_2: string }[] }>(
      scope,
      "region",
      ["id", "countries.iso_2"],
      { currency_code },
    ),
    find<{ region_id: string }>(scope, "region_seller", ["region_id"], {
      seller_id: shop,
    }),
  ]);
  if (!regions.length) {
    throw refuse(`The market doesn't sell in ${currency_code} yet.`);
  }
  const add = regions
    .filter(({ id }) => !joined.some((j) => j.region_id === id))
    .map(({ id }) => ({ region_id: id, seller_id: shop }));
  if (add.length) {
    await linkSellerRegionsWorkflow(scope).run({ input: { add } });
  }
  return regions;
}

/** The countries a shop delivers to: all of the market's. */
async function makeZone(
  scope: MedusaContainer,
  regions: { countries: { iso_2: string }[] }[],
  handle: string,
  location: string,
) {
  const [channel] = await find<{ id: string }>(scope, "sales_channel", ["id"]);
  await linkSalesChannelsToStockLocationWorkflow(scope).run({
    input: { id: location, add: [channel!.id] },
  });
  type Place = {
    fulfillment_providers: { id: string }[] | null;
    fulfillment_sets:
      | { id: string; service_zones: { id: string }[] }[]
      | null;
  };
  const read = async () =>
    (
      await find<Place>(
        scope,
        "stock_location",
        ["fulfillment_providers.id", "fulfillment_sets.id", "fulfillment_sets.service_zones.id"],
        { id: location },
      )
    )[0]!;
  let place = await read();
  if (!place.fulfillment_providers?.some((p) => p.id === "manual_manual")) {
    await batchLinksWorkflow(scope).run({
      input: {
        create: [
          {
            stock_location: { stock_location_id: location },
            fulfillment: { fulfillment_provider_id: "manual_manual" },
          },
        ],
      },
    });
  }
  if (!place.fulfillment_sets?.length) {
    await createLocationFulfillmentSetWorkflow(scope).run({
      input: {
        location_id: location,
        fulfillment_set_data: { name: `Delivery from ${handle}`, type: "shipping" },
      },
    });
    place = await read();
  }
  const set = place.fulfillment_sets![0]!;
  if (set.service_zones[0]) return set.service_zones[0].id;
  const { result } = await createServiceZonesWorkflow(scope).run({
    input: {
      data: [
        {
          fulfillment_set_id: set.id,
          name: `Delivery from ${handle}`,
          geo_zones: regions
            .flatMap((r) => r.countries)
            .map(({ iso_2 }) => ({ type: "country", country_code: iso_2 })),
        },
      ],
    },
  });
  return result[0]!.id;
}
