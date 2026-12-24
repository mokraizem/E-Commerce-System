"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { sendShop } from "@/app/actions";
import cactus from "@/assets/pictures/cactus.webp";
import vase from "@/assets/pictures/vase.webp";
import books from "@/assets/products/books.webp";
import bowl from "@/assets/products/bowl.webp";
import mug from "@/assets/products/mug.webp";
import train from "@/assets/products/train.webp";
import { Button } from "@/components/button";
import { SignOut } from "@/components/sign-out";
import { Stall } from "@/components/stall";
import { TextField } from "@/components/text-field";
import type { VendorShop } from "@/lib/session";
import { type AwningId, awnings, categories, SIGN_LENGTH } from "@/lib/stalls";

const GOODS_TYPE = "application/x-market-goods";
const ON_COUNTER = 3;

const goods = [
  { id: "bowl", name: "Bowl", image: bowl },
  { id: "vase", name: "Vase", image: vase },
  { id: "mug", name: "Mug", image: mug },
  { id: "cactus", name: "Cactus", image: cactus },
  { id: "train", name: "Wooden engine", image: train },
  { id: "books", name: "Notebooks", image: books },
];

type Props = {
  shop?: VendorShop;
  /** The account has no name yet, so the form asks for it. */
  askOwner: boolean;
};

export function OpenShop({ shop, askOwner }: Props) {
  const [editing, setEditing] = useState(!shop);
  const [name, setName] = useState(shop?.name ?? "");
  const [awning, setAwning] = useState<AwningId>(shop?.awning ?? "sap");
  const [counter, setCounter] = useState(["bowl", "vase"]);

  const put = (id: string) => {
    if (goods.some((g) => g.id === id))
      setCounter((on) =>
        on.includes(id) ? on : [...on, id].slice(-ON_COUNTER),
      );
  };
  const take = (id: string) => setCounter((on) => on.filter((x) => x !== id));

  return (
    <section aria-label="Your stall" className="bg-sky pt-26">
      <div className="page-width flex flex-wrap items-end gap-x-18 gap-y-8">
        <div className="min-w-0 grow-999 basis-120 pb-16 max-sm:basis-full">
          <h1 className="text-display text-balance">
            {editing && "Open your shop"}
            {!editing &&
              (shop?.status === "open" ? "You are in" : "Almost there")}
          </h1>
          {editing ? (
            <ShopForm
              shop={shop}
              askOwner={askOwner}
              name={name}
              setName={setName}
              awning={awning}
              setAwning={setAwning}
              onSent={() => setEditing(false)}
            />
          ) : (
            <>
              <p className="my-6 max-w-[32ch] text-[24px] leading-[1.35] font-semibold">
                {shop?.status === "open"
                  ? `${shop.name} is approved. The dashboard to run it comes in a later step.`
                  : `${shop?.name} is waiting for approval. Your dashboard stays locked until an admin says yes.`}
              </p>
              <div className="flex flex-wrap gap-2">
                {shop?.status === "waiting" && (
                  <Button className="min-h-13" onClick={() => setEditing(true)}>
                    Change something
                  </Button>
                )}
                <SignOut className="min-h-13" />
              </div>
            </>
          )}
        </div>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra, the buttons below do the same */}
        <div
          className="relative mx-auto w-full max-w-100 flex-[0_1_400px]"
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes(GOODS_TYPE))
              event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            put(event.dataTransfer.getData(GOODS_TYPE));
          }}
        >
          <Stall awning={awning} name={name || "Your shop"} priority />
          <div className="absolute inset-x-[15%] top-[26%] flex h-[36.4%] items-end justify-center gap-2.5">
            {counter.map((id) => {
              const item = goods.find((g) => g.id === id);
              return (
                item && (
                  <Image
                    key={id}
                    src={item.image}
                    alt={item.name}
                    title="Double-click to take it off"
                    draggable={false}
                    onDoubleClick={() => take(id)}
                    className="h-auto max-h-[88%] w-auto max-w-[30%] min-w-0"
                  />
                )
              );
            })}
          </div>
        </div>
      </div>
      <div className="border-t-8 border-[light-dark(#c3beb4,#3a565d)] bg-pavement pt-6 pb-8">
        <div className="page-width flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="flex-[1_1_280px]">
            Try it with a few things. Drag them onto the counter, or press them.
          </p>
          <div className="flex flex-wrap gap-2">
            {goods.map(({ id, name, image }) => {
              const on = counter.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  draggable
                  aria-label={name}
                  aria-pressed={on}
                  onDragStart={(event) =>
                    event.dataTransfer.setData(GOODS_TYPE, id)
                  }
                  onClick={() => (on ? take(id) : put(id))}
                  className="grid size-18 cursor-grab place-items-center rounded-[22px] bg-[light-dark(#ffffff,#3a565d)] p-2 transition-opacity aria-pressed:opacity-40"
                >
                  <Image
                    src={image}
                    alt=""
                    draggable={false}
                    className="h-auto max-h-13.5 w-auto max-w-13"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

type FormProps = Props & {
  name: string;
  setName: (name: string) => void;
  awning: AwningId;
  setAwning: (id: AwningId) => void;
  onSent: () => void;
};

function ShopForm({
  shop,
  askOwner,
  name,
  setName,
  awning,
  setAwning,
  onSent,
}: FormProps) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <form
      noValidate
      className="mt-8 flex max-w-140 flex-col gap-5"
      onInput={() => setError("")}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        start(async () => {
          const result = await sendShop(form);
          if (result?.error) setError(result.error);
          else onSent();
        });
      }}
    >
      {askOwner && (
        <TextField label="Your name" name="owner" autoComplete="name" />
      )}
      <TextField
        label="Name on the sign"
        name="name"
        maxLength={SIGN_LENGTH}
        placeholder={`Up to ${SIGN_LENGTH} letters`}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <fieldset>
        <legend className="font-semibold">Awning</legend>
        <div className="-ml-1.5 flex flex-wrap gap-1">
          {awnings.map(({ id, label, dot }) => (
            <label
              key={id}
              title={label}
              className="grid size-13 cursor-pointer place-items-center rounded-full"
            >
              <input
                type="radio"
                name="awning"
                value={id}
                aria-label={label}
                checked={awning === id}
                onChange={() => setAwning(id)}
                className="peer sr-only"
              />
              <span
                style={{ background: dot }}
                className="size-8.5 rounded-full ring-ink ring-offset-3 ring-offset-sky transition peer-checked:ring-3 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-8 peer-focus-visible:outline-focus hover:scale-110"
              />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 font-semibold">What you sell</legend>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <label key={c} className="cursor-pointer">
              <input
                type="checkbox"
                name="sells"
                value={c}
                defaultChecked={shop?.sells.includes(c)}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-11 items-center rounded-full bg-raised px-4.5 font-semibold transition peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-focus">
                {c}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField
        label="Tell us what you will sell"
        name="about"
        maxLength={500}
        placeholder="Anything you like, in your own words"
        defaultValue={shop?.about}
      />
      <div>
        <Button
          type="submit"
          disabled={busy}
          className="min-h-14 px-8 text-[19px]"
        >
          {busy ? "One moment" : "Send for approval"}
        </Button>
        <p className="mt-2.5">
          One account, one shop. An admin checks it before it opens.
        </p>
        <p role="alert" className="min-h-6.25 font-semibold text-alert">
          {error}
        </p>
      </div>
    </form>
  );
}
