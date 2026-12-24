"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import type { Customer, CustomerQuery, Page } from "@/lib/office-types";
import { blockCustomer, findCustomers, unblockCustomer } from "./actions";
import {
  Fold,
  ListEnd,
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

export function Customers({ first }: { first: Page<Customer> }) {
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
          <CustomerRow key={customer.id} customer={customer} />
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

function CustomerRow({ customer }: { customer: Customer }) {
  const { id, email, blocked } = customer;
  const name = customer.name || email;
  const [blocking, setBlocking] = useState(false);
  const { error, busy, run } = useChange();
  return (
    <li
      aria-label={email}
      className="border-b border-ink/15 transition-colors hover:border-ink"
    >
      <div className="flex min-h-18 items-center gap-4 py-2.5">
        <div className="min-w-0 grow">
          <strong className="block truncate">{name}</strong>
          <span className="block truncate text-muted">{email}</span>
          {blocked && <span className="block">You wrote: “{blocked}”</span>}
        </div>
        <span className="text-muted max-md:hidden">
          Since <When at={customer.since} />
        </span>
        <StateButton
          stopped={Boolean(blocked)}
          disabled={busy}
          label={
            blocked
              ? `${email} is blocked. Let them shop again`
              : `${email} can shop. Block them`
          }
          onPress={() =>
            blocked
              ? run(() => unblockCustomer(id))
              : setBlocking((open) => !open)
          }
        >
          {blocked ? "Blocked" : "Can shop"}
        </StateButton>
      </div>
      <Problem>{error}</Problem>
      {blocking && !blocked && (
        <Fold>
          <div className="max-w-180 pt-2 pb-6">
            <Reason
              title={`Why do you block ${name}?`}
              label="They read this when they sign in"
              reasons={reasons}
              button="Block them"
              onBack={() => setBlocking(false)}
              onSend={(reason) => blockCustomer(id, reason)}
              onSent={() => setBlocking(false)}
            />
          </div>
        </Fold>
      )}
    </li>
  );
}
