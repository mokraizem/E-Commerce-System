"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { TextField } from "@/components/text-field";
import type { Customer, CustomerQuery, Page } from "@/lib/office-types";
import {
  blockCustomer,
  deleteCustomer,
  findCustomers,
  renameCustomer,
  sendPasswordLink,
  unblockCustomer,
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
  When,
} from "./parts";
import { TYPING, useList } from "./use-list";

export const allCustomers: CustomerQuery = { words: "", blocked: false };

const reasons = [
  "You asked for money back on goods you kept",
  "You were rude to a shop",
  "Your payments were not yours to make",
];

type Props = {
  first: Page<Customer>;
  onOrders: (customer: Customer) => void;
};

export function Customers({ first, onOrders }: Props) {
  const list = useList(findCustomers, first, allCustomers);
  const { query, search } = list;
  return (
    <Section
      id="customers"
      title="Customers"
      tools={
        <Search
          label="Find a customer"
          value={query.words}
          onSearch={(words) => search({ ...query, words }, TYPING)}
        />
      }
    >
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Chip
          pressed={!query.blocked}
          onPress={() => search({ ...query, blocked: false })}
        >
          All
        </Chip>
        <Chip
          pressed={query.blocked}
          onPress={() => search({ ...query, blocked: true })}
        >
          Blocked
        </Chip>
      </div>
      <ul aria-label="Customers" className="border-t-2 border-ink">
        {list.items.map((customer) => (
          <CustomerRow
            key={customer.id}
            customer={customer}
            onOrders={() => onOrders(customer)}
          />
        ))}
      </ul>
      <ListEnd
        shown={list.items.length}
        count={list.count}
        failed={list.failed}
        empty={
          query.blocked
            ? "Nobody is blocked."
            : query.words
              ? "No customer fits this search."
              : "Nobody has made a customer account yet."
        }
        onMore={list.more}
      />
    </Section>
  );
}

type RowProps = { customer: Customer; onOrders: () => void };

function CustomerRow({ customer, onOrders }: RowProps) {
  const { id, email, blocked } = customer;
  const name = customer.name || email;
  const [open, setOpen] = useState<"" | "details" | "block">("");
  const { error, busy, run } = useChange();
  const toggle = (part: "details" | "block") =>
    setOpen(open === part ? "" : part);
  return (
    <li
      aria-label={email}
      className="border-b border-ink/15 transition-colors hover:border-ink"
    >
      <div className="flex min-h-18 items-center gap-4 py-2.5">
        <button
          type="button"
          aria-expanded={open === "details"}
          onClick={() => toggle("details")}
          className="flex min-h-13 min-w-0 grow items-center gap-4 rounded-card-inner text-left"
        >
          <span className="min-w-0 grow">
            <strong className="block truncate">{name}</strong>
            <span className="block truncate text-muted">{email}</span>
            {blocked && <span className="block">You wrote: “{blocked}”</span>}
          </span>
          <span className="text-muted max-md:hidden">
            Since <When at={customer.since} />
          </span>
        </button>
        <StateButton
          stopped={Boolean(blocked)}
          disabled={busy}
          label={
            blocked
              ? `${email} is blocked. Let them shop again`
              : `${email} can shop. Block them`
          }
          onPress={() =>
            blocked ? run(() => unblockCustomer(id)) : toggle("block")
          }
        >
          {blocked ? "Blocked" : "Can shop"}
        </StateButton>
      </div>
      <Problem>{error}</Problem>
      {open === "details" && (
        <Fold>
          <CustomerDetails customer={customer} onOrders={onOrders} />
        </Fold>
      )}
      {open === "block" && !blocked && (
        <Fold>
          <div className="max-w-180 pt-2 pb-6">
            <Reason
              title={`Why do you block ${name}?`}
              label="They read this when they sign in"
              reasons={reasons}
              button="Block them"
              onBack={() => setOpen("")}
              onSend={(reason) => blockCustomer(id, reason)}
              onSent={() => setOpen("")}
            />
          </div>
        </Fold>
      )}
    </li>
  );
}

function CustomerDetails({ customer, onOrders }: RowProps) {
  const { id, name, email } = customer;
  const [done, setDone] = useState("");
  const [deleting, setDeleting] = useState(false);
  const { error, busy, run } = useChange();
  return (
    <div className="flex max-w-180 flex-col gap-3 pt-2 pb-6">
      <form
        aria-label={`Details of ${email}`}
        onChange={() => setDone("")}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          run(
            () => renameCustomer(id, form),
            () => setDone("Saved."),
          );
        }}
        className={`${PANEL} flex items-end gap-2`}
      >
        <TextField
          label="Name"
          name="name"
          maxLength={80}
          defaultValue={name}
          className="min-w-0 grow"
        />
        <Button type="submit" disabled={busy} className="min-h-14">
          Save
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <Button look="quiet" onClick={onOrders}>
          See their orders
        </Button>
        <Button
          look="quiet"
          disabled={busy}
          onClick={() =>
            run(
              () => sendPasswordLink(email),
              () =>
                setDone("They get a link by email. It works for 15 minutes."),
            )
          }
        >
          Send a password link
        </Button>
        <Button
          look="quiet"
          aria-expanded={deleting}
          onClick={() => setDeleting(!deleting)}
        >
          Delete the account
        </Button>
        <span role="status">{done}</span>
      </div>
      {deleting && (
        <div className={PANEL}>
          <p className="mb-3">
            {name || email} can't sign in anymore, and it can't be undone. Their
            orders stay in the market. With the same email they can start a new
            account. To keep them out, block them instead.
          </p>
          <Button
            disabled={busy}
            onClick={() => run(() => deleteCustomer(id))}
            className="bg-[#c23321] text-white hover:bg-[#a92917]"
          >
            Delete it for good
          </Button>
        </div>
      )}
      <Problem>{error}</Problem>
    </div>
  );
}
