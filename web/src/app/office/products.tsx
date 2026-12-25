"use client";

import * as m from "motion/react-m";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { TextArea, TextField } from "@/components/text-field";
import { money, SIGN } from "@/lib/market";
import type { Product, ProductQuery } from "@/lib/office-types";
import {
  deleteProduct,
  hideProduct,
  savePrice,
  saveProduct,
  showProduct,
} from "./actions";
import {
  Fold,
  ListEnd,
  PANEL,
  Problem,
  Reason,
  Search,
  Section,
  StateButton,
  useChange,
} from "./parts";
import { type List, TYPING } from "./use-list";

export const allProducts: ProductQuery = { words: "", hidden: false };

const reasons = [
  "This may not be sold here",
  "The photo shows something else",
  "The price can't be right",
  "Buyers say it is unsafe",
];

function priceOf({ offers }: Product) {
  const prices = offers.map((offer) => offer.price);
  if (!prices.length) return "No price";
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? money(low) : `${money(low)} to ${money(high)}`;
}

function stateOf(product: Product) {
  if (product.removed) return "Deleted by the shop";
  if (product.hidden) return "Hidden by you";
  return product.onSale ? "On sale" : "Hidden by the shop";
}

export function Products({ list }: { list: List<Product, ProductQuery> }) {
  const { query, search } = list;
  const { shop } = query;
  const [opened, setOpened] = useState("");
  const [hiding, setHiding] = useState("");
  const [dragged, setDragged] = useState<Product>();
  const { error, busy, run } = useChange();

  const toggleSale = (product: Product) => {
    if (product.hidden) return run(() => showProduct(product.id));
    setOpened("");
    setHiding(hiding === product.id ? "" : product.id);
  };

  return (
    <Section
      id="products"
      title={shop ? `Products of ${shop.name}` : "Products"}
      tools={
        <Search
          label="Find a product"
          value={query.words}
          onSearch={(words) => search({ ...query, words }, TYPING)}
        />
      }
    >
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Chip
          pressed={!query.hidden}
          onPress={() => search({ ...query, hidden: false })}
        >
          All
        </Chip>
        <Chip
          pressed={query.hidden}
          onPress={() => search({ ...query, hidden: true })}
        >
          Hidden by you
        </Chip>
        {shop && (
          <Button
            look="quiet"
            onClick={() => search({ ...query, shop: undefined })}
          >
            Show every shop
          </Button>
        )}
      </div>
      <Problem>{error}</Problem>
      <ul aria-label="Products" className="border-t-2 border-ink">
        {list.items.map((product) => (
          <li
            key={product.id}
            aria-label={product.name}
            className="border-b border-ink/15 transition-colors hover:border-ink"
          >
            <div className="flex items-center gap-3 py-2.5">
              {/* biome-ignore lint/a11y/noStaticElementInteractions: dragging is an extra, the button does the same */}
              <div
                draggable={!product.removed}
                title={product.removed ? undefined : "Drag to the tray below"}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", product.name);
                  // Changing the page right now would end the drag in Chrome.
                  setTimeout(() => setDragged(product));
                }}
                onDragEnd={() => setDragged(undefined)}
                className={`size-16 shrink-0 overflow-hidden rounded-card-inner bg-fill transition active:scale-94 ${product.removed ? "" : "cursor-grab"} ${product.onSale ? "" : "opacity-45 grayscale"}`}
              >
                {product.image && (
                  <Image
                    src={product.image}
                    alt=""
                    width={128}
                    height={128}
                    draggable={false}
                    className="size-full object-cover"
                  />
                )}
              </div>
              <button
                type="button"
                aria-expanded={opened === product.id}
                onClick={() => {
                  setHiding("");
                  setOpened(opened === product.id ? "" : product.id);
                }}
                className="flex min-h-13 min-w-0 grow flex-wrap items-center gap-x-4 rounded-card-inner text-left"
              >
                <span className="min-w-0 grow basis-40">
                  <strong className="block truncate">{product.name}</strong>
                  <span className="block truncate text-muted">
                    {[...new Set(product.offers.map((o) => o.shop))].join(
                      ", ",
                    ) || "No shop sells it"}
                  </span>
                </span>
                <span className="font-semibold">{priceOf(product)}</span>
              </button>
              {product.removed ? (
                <span className="text-muted">{stateOf(product)}</span>
              ) : (
                <StateButton
                  stopped={Boolean(product.hidden)}
                  disabled={busy}
                  label={
                    product.hidden
                      ? `${product.name} is hidden. Put it back on sale`
                      : `${product.name}: ${stateOf(product).toLowerCase()}. Hide it`
                  }
                  onPress={() => toggleSale(product)}
                >
                  {stateOf(product)}
                </StateButton>
              )}
            </div>
            {hiding === product.id && !product.hidden && (
              <Fold>
                <div className="max-w-180 pt-2 pb-6">
                  <Reason
                    title={`Why do you hide ${product.name}?`}
                    label="The shop gets this by email"
                    reasons={reasons}
                    button="Hide the product"
                    onBack={() => setHiding("")}
                    onSend={(reason) => hideProduct(product.id, reason)}
                    onSent={() => setHiding("")}
                  />
                </div>
              </Fold>
            )}
            {opened === product.id && (
              <Fold>
                <ProductDetails product={product} />
              </Fold>
            )}
          </li>
        ))}
      </ul>
      <ListEnd
        shown={list.items.length}
        count={list.count}
        failed={list.failed}
        empty={
          query.hidden
            ? "You have not hidden any product."
            : "No product fits this search."
        }
        onMore={list.more}
      />
      {dragged && (
        <Tray
          product={dragged}
          onDrop={() => {
            setDragged(undefined);
            if (dragged.hidden || hiding !== dragged.id) toggleSale(dragged);
          }}
        />
      )}
    </Section>
  );
}

/** Slides in while a product is dragged. */
function Tray({ product, onDrop }: { product: Product; onDrop: () => void }) {
  const [over, setOver] = useState(false);
  return (
    <m.div
      initial={{ y: 140 }}
      animate={{ y: 0, scale: over ? 1.03 : 1 }}
      transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
      className={`fixed inset-x-5 bottom-5 z-30 mx-auto grid min-h-28 max-w-160 place-items-center rounded-card px-6 text-center text-lead font-bold text-white ${product.hidden ? "bg-[#1f5a32]" : "bg-[#c23321]"}`}
    >
      {product.hidden
        ? `Drop here to sell ${product.name} again`
        : `Drop here to take ${product.name} off sale`}
    </m.div>
  );
}

function ProductDetails({ product }: { product: Product }) {
  const [saved, setSaved] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const text = useChange();
  const removal = useChange();

  return (
    <div className="flex flex-wrap items-start gap-4 pt-2 pb-8">
      <form
        aria-label={`Details of ${product.name}`}
        onChange={() => setSaved(false)}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          text.run(
            () => saveProduct(product.id, form),
            () => setSaved(true),
          );
        }}
        className={`${PANEL} flex min-w-0 grow-2 basis-100 flex-col gap-3 max-sm:basis-full`}
      >
        {product.hidden && <p>You hid it and wrote: “{product.hidden}”</p>}
        <TextField
          label="Name"
          name="name"
          maxLength={120}
          defaultValue={product.name}
        />
        <TextField
          label="Caption, one line under the name"
          name="caption"
          maxLength={90}
          defaultValue={product.caption}
        />
        <TextArea
          label="Description"
          name="about"
          rows={4}
          maxLength={5000}
          defaultValue={product.about}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={text.busy}>
            {text.busy ? "Saving" : "Save the text"}
          </Button>
          <span role="status">{saved && "Saved."}</span>
        </div>
        <Problem>{text.error}</Problem>
      </form>
      <div className="flex min-w-0 grow basis-72 flex-col gap-3 max-sm:basis-full">
        {product.offers.length > 0 && (
          <div className={`${PANEL} flex flex-col gap-3`}>
            {product.offers.map((offer) => (
              <PriceForm key={offer.id} offer={offer} />
            ))}
          </div>
        )}
        {deleting ? (
          <div className={PANEL}>
            <p className="mb-3">
              This deletes {product.name} from the market and from the shop. It
              can't be undone.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={removal.busy}
                onClick={() => removal.run(() => deleteProduct(product.id))}
                className="bg-[#c23321] text-white hover:bg-[#a92917]"
              >
                Delete it for good
              </Button>
              <Button
                look="quiet"
                className="min-h-12"
                onClick={() => setDeleting(false)}
              >
                Keep it
              </Button>
            </div>
            <Problem>{removal.error}</Problem>
          </div>
        ) : (
          <Button
            look="quiet"
            className="self-start"
            onClick={() => setDeleting(true)}
          >
            Delete the product
          </Button>
        )}
      </div>
    </div>
  );
}

function PriceForm({ offer }: { offer: Product["offers"][number] }) {
  const [saved, setSaved] = useState(false);
  const { error, busy, run } = useChange();
  const label = ["Price at", offer.shop, offer.finish && `, ${offer.finish}`]
    .filter(Boolean)
    .join(" ")
    .replace(" ,", ",");
  return (
    <form
      aria-label={label}
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        run(
          () => savePrice(offer.id, form),
          () => setSaved(true),
        );
      }}
    >
      <div className="flex items-end gap-2">
        <TextField
          label={`${label}, in ${SIGN}`}
          name="price"
          inputMode="decimal"
          defaultValue={offer.price.toFixed(2)}
          className="min-w-0 grow"
        />
        <Button type="submit" disabled={busy} className="min-h-14">
          {saved ? "Saved" : "Save"}
        </Button>
      </div>
      <Problem>{error}</Problem>
    </form>
  );
}
