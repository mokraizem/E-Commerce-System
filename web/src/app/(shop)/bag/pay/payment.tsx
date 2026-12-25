"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { type BagItem, type Parcel, parcelsOf, useBag } from "@/lib/bag";
import {
  type CheckoutOptions,
  type Method,
  methods,
  money,
  plural,
  productPath,
  withFinish,
} from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { placeOrder } from "../actions";
import { Steps } from "../steps";
import { onTotal, sumOf, Total } from "../total";
import { useFreshBag } from "../use-fresh-bag";

const FORM = "address";
const paidBy: Record<Method, string> = {
  card: "By card",
  paypal: "With PayPal",
  cash: "Cash at the door",
};

type Props = {
  buyer: { name: string; email: string };
  options?: CheckoutOptions;
};

/** Paying for what is in the bag. A bag that can't be ordered goes back to its own page, which says why. */
export function PayBag(props: Props) {
  const router = useRouter();
  const { parcels, loaded, isReady, check } = useFreshBag();
  const [placed, setPlaced] = useState(false);
  const goBack = loaded && !isReady && !placed;
  useEffect(() => {
    if (goBack) router.replace("/bag");
  }, [goBack, router]);

  if (placed) return <Placed />;
  // The bag is read in the browser, so the server can't show this yet.
  if (!loaded || !isReady) return null;
  return (
    <Checkout
      {...props}
      parcels={parcels}
      order={useBag.getState().order}
      top={<Steps now="pay" onBag={() => router.push("/bag")} />}
      onRefused={check}
      onPlaced={() => {
        setPlaced(true);
        useBag.getState().empty();
      }}
    />
  );
}

/** Paying for one product right away. The bag stays as it is. */
export function PayOne(props: Props & { item: BagItem; order: string }) {
  const { item } = props;
  const router = useRouter();
  const [placed, setPlaced] = useState(false);
  if (placed) return <Placed />;
  const { product, count } = item;
  return (
    <Checkout
      {...props}
      parcels={parcelsOf([item])}
      top={
        <Link
          href={productPath(product)}
          className="inline-flex min-h-11 items-center underline underline-offset-3"
        >
          {`Back to ${withFinish(product)}`}
        </Link>
      }
      only={`Only ${count} × ${withFinish(product)}. Your bag stays as it is.`}
      onRefused={async () => router.refresh()}
      onPlaced={() => setPlaced(true)}
    />
  );
}

const Placed = () => (
  <h1 role="status" className="mt-15 text-display text-balance">
    Your order is placed
  </h1>
);

type CheckoutProps = Props & {
  parcels: Parcel[];
  /** Names this order. Sending the same one twice buys once. */
  order: string;
  /** Above the heading, the way back. */
  top: ReactNode;
  /** What is bought, if it isn't the whole bag. */
  only?: string;
  onRefused: () => Promise<void>;
  onPlaced: () => void;
};

/** How to pay and where it goes. Only what every shop in the bag accepts can be used. */
function Checkout(props: CheckoutProps) {
  const { parcels, buyer, options, order, top, only } = props;
  const { onRefused, onPlaced } = props;
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const ways = options?.methods ?? [];
  /** What a shop takes right now. */
  const waysOf = ({ shop }: Parcel) =>
    shop.pays.filter(
      (id) => id !== "cash" || !options?.no_cash.includes(shop.id),
    );
  const takenBy = (id: Method) =>
    parcels.filter((p) => waysOf(p).includes(id)).length;
  const [picked, pick] = useState(
    () => ways.find((w) => takenBy(w.id) === parcels.length)?.id,
  );
  const way = ways.find((w) => w.id === picked);
  const covers = !!way && takenBy(way.id) === parcels.length;
  const countries = options?.countries ?? [];
  const last = options?.address;

  function submit(form: FormData) {
    if (!way) return;
    setError("");
    const items = parcels.flatMap((p) => p.items);
    start(async () => {
      const answer = await placeOrder(
        {
          key: order,
          items: items.map((i) => ({ offer: i.product.id, count: i.count })),
          method: way.id,
          total: sumOf(parcels),
        },
        form,
      ).catch(() => ({
        error: "We can't reach the market right now. Try again soon.",
      }));
      if ("error" in answer) {
        setError(answer.error);
        await onRefused().catch(() => {});
        return;
      }
      onPlaced();
      router.replace(`/orders/${answer.order}?new=1`);
    });
  }

  return (
    <>
      {top}
      <h1 className="mt-4 mb-8 text-[clamp(40px,5vw,64px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
        How do you want to pay?
      </h1>
      {only && <p className="-mt-3 mb-8 text-[19px] font-semibold">{only}</p>}
      <div className="flex flex-wrap items-start gap-x-16 gap-y-10">
        <div className="min-w-0 flex-[999_1_560px] max-sm:basis-full">
          <section aria-label="Payment">
            <p className="mb-4 max-w-[60ch]">
              {ways.length
                ? "Each shop decides what it accepts."
                : "Paying isn't possible here yet. Your bag stays as it is until it is."}
            </p>
            <div className="flex flex-wrap gap-2">
              {ways.map(({ id, test }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === picked}
                  onClick={() => pick(id)}
                  className="min-h-21 max-w-90 flex-[1_1_170px] rounded-3xl bg-fill px-5 py-3 text-left transition duration-300 ease-settle hover:-translate-y-1 active:scale-97 aria-pressed:shadow-[inset_0_0_0_3px_var(--color-ink)]"
                >
                  <strong className="block text-[19px]">
                    {methods[id]}
                    {test && ", as a test"}
                  </strong>
                  {takenBy(id)} of {plural(parcels.length, "shop")}
                </button>
              ))}
            </div>
            {way?.test && (
              <p className="mt-4 max-w-[60ch] font-semibold">
                This market still runs with test payments. You don't enter a
                card, and no money moves.
              </p>
            )}
            <ul className="mt-4 flex flex-col gap-2">
              {parcels.map((parcel) => (
                <Row
                  key={parcel.shop.id}
                  parcel={parcel}
                  taken={ways
                    .map((w) => w.id)
                    .filter((id) => waysOf(parcel).includes(id))}
                  hasWays={ways.length > 0}
                  picked={picked}
                />
              ))}
            </ul>
          </section>
          <section aria-labelledby="where" className="mt-12">
            <h2
              id="where"
              className="text-[32px] leading-[1.05] font-bold tracking-[-0.02em]"
            >
              Where should it go?
            </h2>
            <form
              id={FORM}
              noValidate
              onInput={() => setError("")}
              onSubmit={(event) => {
                event.preventDefault();
                submit(new FormData(event.currentTarget));
              }}
              className="mt-5 flex flex-wrap gap-3 [--color-field:light-dark(#e9ecee,#1f3b41)]"
            >
              <TextField
                label="Full name"
                name="name"
                autoComplete="name"
                maxLength={200}
                defaultValue={last?.name ?? buyer.name}
                className="basis-full"
              />
              <TextField
                label="Street and building"
                name="street"
                autoComplete="street-address"
                maxLength={200}
                defaultValue={last?.street}
                className="basis-full"
              />
              <TextField
                label="City"
                name="city"
                autoComplete="address-level2"
                maxLength={200}
                defaultValue={last?.city}
                className="flex-[2_1_220px]"
              />
              <TextField
                label="Postcode, if any"
                name="postcode"
                autoComplete="postal-code"
                maxLength={20}
                defaultValue={last?.postcode}
                className="flex-[1_1_140px]"
              />
              {countries.length === 1 ? (
                <input
                  type="hidden"
                  name="country"
                  value={countries[0]?.code}
                />
              ) : (
                <label className="basis-full">
                  <span className="mb-1.5 block font-semibold">Country</span>
                  <select
                    name="country"
                    autoComplete="country"
                    defaultValue={last?.country ?? ""}
                    className="h-14 w-full pl-6 text-[19px]"
                  >
                    <option value="">Choose one</option>
                    {countries.map(({ code, name }) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </form>
            <p className="mt-4">
              {countries.length === 1 &&
                `The market delivers in ${countries[0]?.name} for now. `}
              Your receipt goes to {buyer.email}.
            </p>
          </section>
        </div>
        <Total
          label="Payments"
          parcels={parcels}
          below={
            <>
              <Button
                type="submit"
                form={FORM}
                disabled={busy || !covers}
                className={onTotal}
              >
                {busy ? "One moment" : "Place the order"}
              </Button>
              <p role="alert" className="mt-3 font-semibold text-alert">
                {error}
              </p>
            </>
          }
        >
          <strong className="block text-[24px] leading-[1.2]">
            {covers
              ? way.id === "cash"
                ? parcels.length > 1
                  ? "You pay for each parcel at your door"
                  : "You pay at your door"
                : "One payment covers everything"
              : "Your bag can't be paid yet"}
          </strong>
          {way && covers && (
            <div className="mt-3 border-t border-white/25 pt-3">
              <p className="flex justify-between gap-3 font-semibold">
                <span>{paidBy[way.id]}</span>
                <span>{money(sumOf(parcels))}</span>
              </p>
              {way.id === "cash" && parcels.length > 1 ? (
                <ul>
                  {parcels.map((p) => (
                    <li key={p.shop.id} className="flex justify-between gap-3">
                      <span>{p.shop.name}</span>
                      <span>{money(sumOf([p]))}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{parcels.map((p) => p.shop.name).join(", ")}</p>
              )}
            </div>
          )}
        </Total>
      </div>
    </>
  );
}

/** One shop, what it gets, and which of the ways to pay it accepts. */
function Row({
  parcel,
  taken,
  hasWays,
  picked,
}: {
  parcel: Parcel;
  taken: Method[];
  /** The market takes money at all. */
  hasWays: boolean;
  picked?: Method;
}) {
  const { shop } = parcel;
  return (
    <li
      style={paintOf(shop)}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 rounded-3xl bg-(--tint) px-5 py-4"
    >
      <span className="flex items-center gap-2.5 text-[19px]">
        <span
          aria-hidden="true"
          className="size-3.5 flex-none rounded-full"
          style={{ background: shop.dot }}
        />
        <strong>{shop.name}</strong>
        <span>{money(sumOf([parcel]))}</span>
      </span>
      {taken.length ? (
        <span className="font-semibold">
          {taken.map((id) => methods[id]).join(", ")}
        </span>
      ) : (
        hasWays && <span className="font-semibold">Can't be paid here yet</span>
      )}
      {picked && !taken.includes(picked) && (
        <p className="basis-full">
          Save this shop's things for later to order the rest.
        </p>
      )}
    </li>
  );
}
