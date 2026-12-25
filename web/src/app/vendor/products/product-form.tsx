"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { Stepper } from "@/components/stepper";
import { TextArea, TextField } from "@/components/text-field";
import {
  CAPTION_LENGTH,
  type Goods,
  type GoodsInput,
  NAME_LENGTH,
  toNumber,
} from "@/lib/goods";
import { money, type Rates, type Shop, SIGN } from "@/lib/market";
import type { Category } from "@/lib/own-shop";
import { paintOf } from "@/lib/stalls";
import { deleteGoods, saveGoods } from "./actions";
import { DeliveryFields, toDelivery, toTexts } from "./delivery-fields";
import { handover } from "./handover";
import { PhotoSide } from "./photo-side";
import { Saved } from "./saved";
import { SizeNextToMug } from "./size-next-to-mug";
import { isModel, useModel } from "./use-model";
import { usePhotos } from "./use-photos";

const AWAY = "We can't reach the market right now. Try again soon.";

type Props = {
  /** The product to change. Without it, the form makes a new one. */
  goods?: Goods;
  shop: Shop;
  categories: Category[];
  /** What the market keeps of each sale. */
  rates: Rates;
  /** The shop has never said what delivery costs. */
  askDelivery: boolean;
};

export function ProductForm(props: Props) {
  // A new key empties the whole form.
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState<Goods>();
  if (saved)
    return (
      <Saved
        goods={saved}
        shop={props.shop}
        onAgain={() => {
          setSaved(undefined);
          setRound(round + 1);
        }}
      />
    );
  return (
    <Fields
      key={round}
      {...props}
      askDelivery={props.askDelivery && !round}
      onAdded={setSaved}
    />
  );
}

function Fields({
  goods,
  shop,
  categories,
  rates,
  askDelivery,
  onAdded,
}: Props & { onAdded: (goods: Goods) => void }) {
  const router = useRouter();
  const [name, setName] = useState(goods?.name ?? "");
  const [price, setPrice] = useState(String(goods?.price ?? ""));
  const [stock, setStock] = useState(goods?.stock ?? 1);
  const [category, setCategory] = useState(
    // A shop that sells one kind of thing doesn't need to pick it each time.
    goods?.category ??
      (shop.sells.length === 1
        ? categories.find((c) => c.name === shop.sells[0])?.id
        : undefined) ??
      "",
  );
  const [caption, setCaption] = useState(goods?.caption ?? "");
  const [about, setAbout] = useState(goods?.about ?? "");
  const [width, setWidth] = useState(String(goods?.width ?? ""));
  const [height, setHeight] = useState(String(goods?.height ?? ""));
  const [delivery, setDelivery] = useState(toTexts(null));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const errorId = useId();
  const photos = usePhotos(goods, setError);
  const model = useModel(goods);

  // What was dropped onto the empty stall, one page ago.
  const first = useRef((files: File[]) => {
    const pictures = files.filter((file) => !isModel(file));
    const last = files.findLast(isModel);
    if (last) model.add(last);
    if (pictures.length) photos.add(pictures);
  });
  useEffect(() => {
    const dropped = handover.photos;
    handover.photos = [];
    if (dropped.length) first.current(dropped);
  }, []);

  const amount = toNumber(price) ?? 0;
  const rate = rates.categories[category] ?? rates.usual;
  const cut = Math.round(amount * rate) / 100;
  const isOnSale = !!goods && !goods.hidden;

  function findMistake(hidden: boolean) {
    if (!photos.photos.length) return "Add at least one photo.";
    if (!name.trim()) return "Say what it is.";
    if (!amount) return "Set a price first.";
    if (!hidden && !stock && !isOnSale)
      return "You have none in stock. Add some, or save it hidden.";
    if (!category) return "Pick where people should find it.";
    if ([width, height].some((s) => s.trim() && !toNumber(s)))
      return "Write the size in numbers, or leave it out.";
    return "";
  }

  function save(hidden: boolean) {
    const mistake = findMistake(hidden);
    setError(mistake);
    if (mistake) return;
    start(async () => {
      const [addresses, modelAddress] = await Promise.all([
        photos.addresses(),
        model.address(),
      ]);
      if (!addresses || modelAddress === undefined) return;
      const input: GoodsInput = {
        name,
        caption,
        about,
        price: amount,
        stock,
        category,
        photos: addresses,
        model: modelAddress,
        width: toNumber(width) ?? null,
        height: toNumber(height) ?? null,
        cutout: !!photos.photos[0]?.isCutout,
        hidden,
      };
      const result = await saveGoods(input, {
        old: goods?.id,
        delivery: askDelivery ? toDelivery(delivery) : undefined,
      }).catch(() => ({ error: AWAY }));
      if (result.error !== undefined) return setError(result.error);
      if (goods) return router.push("/vendor/products");
      onAdded(result.data);
      scrollTo(0, 0);
    });
  }

  function remove(id: string) {
    start(async () => {
      const result = await deleteGoods(id).catch(() => ({ error: AWAY }));
      if (result.error !== undefined) return setError(result.error);
      if (result.data.can_return) handover.deleted = { id, name };
      router.push("/vendor/products");
    });
  }

  return (
    <main>
      <form
        noValidate
        aria-describedby={errorId}
        onInput={() => setError("")}
        onSubmit={(event) => {
          event.preventDefault();
          save(false);
        }}
        style={paintOf(shop)}
        className="flex min-h-225 flex-wrap [--color-field:var(--color-fill)]"
      >
        <PhotoSide
          {...photos}
          model={model}
          price={money(amount)}
          name={name || "Your product"}
        />
        <div className="flex min-w-0 flex-[1_1_440px] justify-center px-[clamp(20px,4vw,48px)] pt-26 pb-14 max-sm:basis-full max-sm:pt-10">
          <div className="flex w-full max-w-140 flex-col gap-4">
            <h1 className="mb-3.5 text-[clamp(40px,4.6vw,60px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
              {goods ? "Change this product" : "New product"}
            </h1>
            <TextField
              label="What is it?"
              maxLength={NAME_LENGTH}
              placeholder="Speckled bottle with two cups"
              autoComplete="off"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <div className="flex flex-wrap gap-3.5">
              <label className="flex-[1_1_190px]">
                <span className="mb-1.5 block font-semibold">Price</span>
                <span className="field flex items-center px-6 text-[28px] font-extrabold tracking-[-0.03em]">
                  {SIGN}
                  <input
                    aria-label="Price"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={price}
                    onChange={(event) =>
                      setPrice(event.target.value.replace(/[^\d.,]/g, ""))
                    }
                    className="h-14 w-full min-w-0 placeholder:font-extrabold"
                  />
                </span>
              </label>
              <div className="flex-[1_1_190px]">
                <span className="mb-1.5 block font-semibold">
                  How many do you have?
                </span>
                <Stepper
                  large
                  label="How many do you have?"
                  thing="in stock"
                  value={stock}
                  onChange={(value) => {
                    setStock(value);
                    setError("");
                  }}
                />
              </div>
            </div>
            <p role="status" className="mx-1 min-h-6.25">
              {amount > 0 &&
                `You keep ${money(amount - cut)} of each one. We take ${money(cut)}.`}
            </p>
            <fieldset className="min-w-0">
              <legend className="mb-1.5 font-semibold">
                Where should people find it?
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(({ id, name }) => (
                  <Chip
                    key={id}
                    row="category"
                    pressed={category === id}
                    onPress={() => {
                      setCategory(id);
                      setError("");
                    }}
                  >
                    {name}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <TextField
              label="Caption"
              maxLength={CAPTION_LENGTH}
              placeholder="One line that makes people look twice"
              autoComplete="off"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
            <TextArea
              label="Describe it"
              rows={3}
              maxLength={2000}
              placeholder="What it is made of, and how to look after it"
              value={about}
              onChange={(event) => setAbout(event.target.value)}
            />
            <div className="flex flex-wrap gap-3.5">
              <TextField
                label="Width in cm"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Optional"
                value={width}
                onChange={(event) => setWidth(event.target.value)}
                className="flex-[1_1_150px]"
              />
              <TextField
                label="Height in cm"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Optional"
                value={height}
                onChange={(event) => setHeight(event.target.value)}
                className="flex-[1_1_150px]"
              />
            </div>
            <SizeNextToMug width={toNumber(width)} height={toNumber(height)} />
            {askDelivery && (
              <fieldset className="mt-3.5 min-w-0">
                <legend className="text-2xl leading-[1.2] font-bold tracking-[-0.01em]">
                  Delivery from your shop
                </legend>
                <p className="mt-1 mb-3">
                  Asked only this once. It counts for everything you sell, and
                  you can change it later.
                </p>
                <DeliveryFields value={delivery} onChange={setDelivery} />
              </fieldset>
            )}
            <p
              id={errorId}
              role="alert"
              className="mx-1 mt-1 min-h-6.25 font-semibold text-alert"
            >
              {error}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={busy}
                className="min-h-14 px-7.5 text-[19px]"
              >
                {busy
                  ? "One moment"
                  : isOnSale
                    ? "Save changes"
                    : "Put it on sale"}
              </Button>
              <Button
                look="quiet"
                disabled={busy}
                onClick={() => save(true)}
                className="min-h-14 px-6"
              >
                {isOnSale ? "Save and hide it" : "Save it hidden"}
              </Button>
              {goods && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(goods.id)}
                  className="min-h-14 rounded-full px-4 font-semibold underline underline-offset-4 hover:bg-ink/8 disabled:opacity-50"
                >
                  Delete it
                </button>
              )}
            </div>
          </div>
        </div>
      </form>
    </main>
  );
}
