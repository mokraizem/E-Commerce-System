"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { sendShop } from "@/app/actions";
import cactus from "@/assets/pictures/cactus.webp";
import vase from "@/assets/pictures/vase.webp";
import books from "@/assets/products/books.webp";
import bowl from "@/assets/products/bowl.webp";
import mug from "@/assets/products/mug.webp";
import train from "@/assets/products/train.webp";
import { Button } from "@/components/button";
import { Form } from "@/components/form";
import { Stall } from "@/components/stall";
import { TextArea, TextField } from "@/components/text-field";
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

const headings = {
  waiting: "Almost there",
  declined: "Not yet",
  open: "You are in",
  paused: "Paused",
};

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
            {!editing && shop && headings[shop.status]}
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
            shop && <Status shop={shop} onEdit={() => setEditing(true)} />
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
          <Stall
            awning={awning}
            name={name || "Your shop"}
            closed={shop?.status === "open" && shop.closed}
            priority
          />
          {shop?.status === "declined" && !editing && <Shutter />}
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

/** Closed until an admin approves the shop. Pointing at it lifts it. */
function Shutter() {
  return (
    <span
      title="The shutter stays down until an admin approves the shop"
      className="group absolute inset-x-[14.5%] top-[25%] z-1 h-[37.8%] overflow-hidden"
    >
      <span className="absolute inset-0 bg-[repeating-linear-gradient(#8d9aa0_0_14px,#a7b2b7_14px_16px)] transition-transform duration-500 ease-settle group-hover:-translate-y-[82%]" />
    </span>
  );
}

/** What happens with the shop, and what the vendor can do about it. */
function Status({ shop, onEdit }: { shop: VendorShop; onEdit: () => void }) {
  const { name, status, reason, handle, closed } = shop;
  const texts = {
    waiting: `${name} is waiting for approval. Your dashboard stays locked until an admin says yes.`,
    declined: `${name} was not approved. Change what is below and send it again.`,
    open: closed
      ? `${name} is closed for now. People can look, but they can't buy until you open it again.`
      : `${name} is open. Fill your counter, and people can find what you sell.`,
    paused: `An admin paused ${name}. Customers can't see it now.`,
  };
  return (
    <>
      <p className="my-6 max-w-[32ch] text-[24px] leading-[1.35] font-semibold">
        {texts[status]}
      </p>
      {reason && status !== "open" && (
        <div className="mb-5 max-w-140 rounded-card bg-raised px-6 py-5">
          <strong>What the admin wrote</strong>
          <p className="mt-1.5 text-lead wrap-anywhere">{reason}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {(status === "waiting" || status === "declined") && (
          <Button className="min-h-13" onClick={onEdit}>
            {status === "waiting"
              ? "Change something"
              : "Change and send again"}
          </Button>
        )}
        {status === "open" && (
          <>
            <Link
              href="/vendor/orders"
              className="inline-flex min-h-13 items-center rounded-full bg-ink px-6 font-semibold text-paper transition hover:bg-ink/85 active:scale-97"
            >
              Your orders
            </Link>
            <Link
              href="/vendor/products"
              className="inline-flex min-h-13 items-center rounded-full bg-ink/8 px-6 font-semibold transition hover:bg-ink/14 active:scale-97"
            >
              Your products
            </Link>
            <Link
              href="/vendor/shop"
              className="inline-flex min-h-13 items-center rounded-full bg-ink/8 px-6 font-semibold transition hover:bg-ink/14 active:scale-97"
            >
              {closed ? "Open it again" : "Sign and awning"}
            </Link>
            <Link
              href={`/shops/${handle}`}
              className="inline-flex min-h-13 items-center rounded-full bg-ink/8 px-6 font-semibold transition hover:bg-ink/14 active:scale-97"
            >
              See it as customers do
            </Link>
          </>
        )}
      </div>
    </>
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
  return (
    <Form
      action={sendShop}
      onDone={onSent}
      button="Send for approval"
      buttonClass="self-start"
      className="mt-8 max-w-140 gap-5"
      footer={<p>One account, one shop. An admin checks it before it opens.</p>}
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
              <span className="inline-flex min-h-11 items-center rounded-full bg-field px-4.5 font-semibold transition peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-focus">
                {c}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea
        label="Tell us what you will sell"
        name="about"
        rows={2}
        maxLength={500}
        placeholder="Anything you like, in your own words"
        defaultValue={shop?.about}
      />
    </Form>
  );
}
