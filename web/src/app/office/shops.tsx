"use client";

import Link from "next/link";
import { type ReactNode, useRef, useState } from "react";
import { approveShop } from "@/app/actions";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { Shutter } from "@/components/shutter";
import { TextArea, TextField } from "@/components/text-field";
import type { Page, Shop, ShopQuery } from "@/lib/office-types";
import { lookOf, SIGN_LENGTH } from "@/lib/stalls";
import { useFlip } from "@/motion/use-flip";
import {
  findShops,
  openShop,
  pauseShop,
  saveShop,
  workInShop,
} from "./actions";
import { AwningPicker } from "./awnings";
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
  When,
} from "./parts";
import { TYPING, useList } from "./use-list";

export const allShops: ShopQuery = { words: "", sort: "new" };

const filters = [
  { status: undefined, name: "All" },
  { status: "open", name: "Open" },
  { status: "paused", name: "Paused" },
  { status: "waiting", name: "Not open yet" },
] as const;

const states = {
  open: "Open",
  paused: "Paused",
  waiting: "Waiting",
  declined: "Declined",
};

const reasons = [
  "Orders are sent too late",
  "Buyers get no answer from you",
  "Your goods are not as described",
  "You asked us to pause it",
];

type Props = { first: Page<Shop>; onProducts: (shop: Shop) => void };

export function Shops({ first, onProducts }: Props) {
  const rows = useRef<HTMLUListElement>(null);
  const flip = useFlip(rows);
  const list = useList(findShops, first, allShops, flip);
  const [opened, setOpened] = useState("");
  const { query, search } = list;

  return (
    <Section
      id="shops"
      title="Shops"
      tools={
        <Search
          label="Find a shop"
          value={query.words}
          onSearch={(words) => search({ ...query, words }, TYPING)}
        />
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {filters.map(({ status, name }) => (
          <Chip
            key={name}
            pressed={query.status === status}
            onPress={() => search({ ...query, status })}
          >
            {name}
          </Chip>
        ))}
        <Button
          look="quiet"
          className="ml-auto max-sm:ml-0"
          onClick={() =>
            search({ ...query, sort: query.sort === "new" ? "name" : "new" })
          }
        >
          {query.sort === "new" ? "Newest first" : "A to Z"}
        </Button>
      </div>
      <ul ref={rows} aria-label="Shops" className="border-t-2 border-ink">
        {list.items.map((shop) => (
          <ShopRow
            key={shop.id}
            shop={shop}
            opened={opened === shop.id}
            onToggle={() => setOpened(opened === shop.id ? "" : shop.id)}
            onProducts={() => onProducts(shop)}
          />
        ))}
      </ul>
      <ListEnd
        shown={list.items.length}
        count={list.count}
        failed={list.failed}
        empty="No shop fits this search."
        onMore={list.more}
      />
    </Section>
  );
}

type RowProps = {
  shop: Shop;
  opened: boolean;
  onToggle: () => void;
  onProducts: () => void;
};

function ShopRow({ shop, opened, onToggle, onProducts }: RowProps) {
  const [pausing, setPausing] = useState(false);
  const { error, busy, run } = useChange();
  const paused = shop.status === "paused";
  const approved = paused || shop.status === "open";

  const pull = (down: boolean) => {
    if (down) setPausing(true);
    else if (paused) run(() => openShop(shop.id));
    else setPausing(false);
  };

  return (
    <li
      aria-label={shop.name}
      className="border-b border-ink/15 transition-colors hover:border-ink"
    >
      <div className="flex items-center gap-3 py-2.5">
        <button
          type="button"
          aria-expanded={opened}
          onClick={onToggle}
          className="flex min-h-13 min-w-0 grow items-center gap-4 rounded-card-inner text-left"
        >
          <span
            style={{ background: lookOf(shop.awning).dot }}
            className="h-9 w-3 shrink-0 rounded-full"
          />
          <span className="min-w-0 grow">
            <strong className="block truncate text-lead">{shop.name}</strong>
            <span className="block truncate text-muted">{shop.email}</span>
          </span>
          <span className="text-muted max-md:hidden">
            Since <When at={shop.since} />
          </span>
        </button>
        <StateButton
          stopped={paused || shop.status === "declined"}
          disabled={busy}
          label={
            approved
              ? `${shop.name} is ${paused ? "paused. Open it again" : "open. Pause it"}`
              : `${shop.name} is ${shop.status}. Look at it`
          }
          onPress={() => {
            if (approved) pull(!paused);
            if (!opened && !paused) onToggle();
          }}
        >
          {states[shop.status]}
        </StateButton>
      </div>
      <Problem>{error}</Problem>
      {opened && (
        <Fold>
          <div className="flex flex-wrap items-start gap-x-12 gap-y-6 pt-2 pb-8">
            <ShopDetails
              shop={shop}
              down={paused || pausing}
              onPull={approved ? pull : undefined}
              onProducts={onProducts}
            >
              {pausing && !paused && (
                <Reason
                  title={`Why do you pause ${shop.name}?`}
                  label="The shop gets this by email"
                  reasons={reasons}
                  button="Pause the shop"
                  onBack={() => setPausing(false)}
                  onSend={(reason) => pauseShop(shop.id, reason)}
                  onSent={() => setPausing(false)}
                />
              )}
              {paused && (
                <p>
                  Nobody can see this shop or buy from it. You wrote: “
                  {shop.reason}”
                </p>
              )}
              {shop.status === "declined" && (
                <div>
                  <p className="mb-3">
                    You declined it and wrote: “{shop.reason}”
                  </p>
                  <Button
                    disabled={busy}
                    onClick={() => run(() => approveShop(shop.id))}
                  >
                    Approve it after all
                  </Button>
                </div>
              )}
              {shop.status === "waiting" && (
                <p>
                  It waits for you in{" "}
                  <a href="#applications" className="font-semibold underline">
                    Applications
                  </a>
                  .
                </p>
              )}
            </ShopDetails>
          </div>
        </Fold>
      )}
    </li>
  );
}

type DetailsProps = {
  shop: Shop;
  down: boolean;
  onPull?: (down: boolean) => void;
  onProducts: () => void;
  children: ReactNode;
};

/** The stall changes along with the form. */
function ShopDetails({
  shop,
  down,
  onPull,
  onProducts,
  children,
}: DetailsProps) {
  const [name, setName] = useState(shop.name);
  const [awning, setAwning] = useState(shop.awning);
  const [saved, setSaved] = useState(false);
  const { error, busy, run } = useChange();

  return (
    <>
      <div className="mx-auto w-full max-w-60">
        <Shutter
          shop={{ name, awning }}
          down={down}
          onPull={onPull ?? (() => {})}
          hints={{ up: "Push up to open the shop", down: "Pull down to pause" }}
        />
        {onPull && (
          <p className="mt-2 text-center text-small text-muted">
            {down ? "Push the shutter up to open" : "Pull the shutter to pause"}
          </p>
        )}
      </div>
      <div className="flex min-w-0 grow basis-100 flex-col gap-4 max-sm:basis-full">
        {children}
        {onPull && <WorkInside shop={shop} />}
        <form
          aria-label={`Details of ${shop.name}`}
          onChange={() => setSaved(false)}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            run(
              () => saveShop({ id: shop.id, handle: shop.handle }, form),
              () => setSaved(true),
            );
          }}
          className={`${PANEL} flex flex-col gap-3`}
        >
          <TextField
            label="Name on the sign"
            name="name"
            maxLength={SIGN_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <TextArea
            label="What it says about itself"
            name="about"
            rows={3}
            maxLength={500}
            defaultValue={shop.about}
          />
          <AwningPicker value={awning} onPick={setAwning} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving" : "Save the shop"}
            </Button>
            <span role="status">{saved && "Saved."}</span>
          </div>
          <Problem>{error}</Problem>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button look="quiet" onClick={onProducts}>
            See its products
          </Button>
          {shop.status === "open" && (
            <Link
              href={`/shops/${shop.handle}`}
              className="inline-flex min-h-11 items-center rounded-full bg-ink/8 px-4.5 font-semibold transition hover:bg-ink/14"
            >
              Visit the shop
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

const inside = [
  {
    page: "products",
    name: "Products",
    about: "Add them, photos, stock, delivery",
  },
  { page: "orders", name: "Orders", about: "Pack them and send them" },
  { page: "returns", name: "Returns", about: "What comes back, and the rules" },
  { page: "messages", name: "Messages", about: "Answer its customers" },
  { page: "payments", name: "Payments", about: "How people can pay here" },
] as const;

/** Leads to the pages that the vendor has, with this shop in them. */
function WorkInside({ shop }: { shop: Shop }) {
  const { error, busy, run } = useChange();
  return (
    <div>
      <p className="mb-2 font-bold">Go into the shop, as its owner can</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {inside.map(({ page, name, about }) => (
          <button
            key={page}
            type="button"
            aria-label={`${name} of ${shop.name}`}
            disabled={busy}
            onClick={() => run(() => workInShop(shop.id, page))}
            className="group rounded-card-inner border-2 border-ink/15 px-4 py-3 text-left transition hover:border-ink active:scale-98 disabled:opacity-60"
          >
            <strong className="flex justify-between">
              {name}
              <span
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-1"
              >
                →
              </span>
            </strong>
            <span className="text-small text-muted">{about}</span>
          </button>
        ))}
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}
