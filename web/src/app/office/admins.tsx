"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import type { Admins as Props } from "@/lib/office-types";
import { inviteAdmin, removeAdmin, withdrawInvite } from "./actions";
import { Fold, PANEL, Problem, Section, useChange, When } from "./parts";

/** Everyone who can open this office, and who was asked to. */
export function Admins({ me, admins, invites }: Props) {
  const { error, busy, run } = useChange();
  return (
    <Section id="admins" title="Admins">
      <ul aria-label="Admins" className="border-t-2 border-ink">
        {admins.map((admin) => (
          <AdminRow key={admin.id} admin={admin} isMe={admin.id === me} />
        ))}
        {invites.map((invite) => (
          <InviteRow key={invite.id} invite={invite} />
        ))}
      </ul>
      <form
        aria-label="New admin"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          run(
            () => inviteAdmin(new FormData(form)),
            () => form.reset(),
          );
        }}
        className={`${PANEL} mt-6 max-w-140`}
      >
        <div className="flex items-end gap-2">
          <TextField
            label="Email of a new admin"
            name="email"
            type="email"
            placeholder="name@example.com"
            className="min-w-0 grow"
          />
          <Button type="submit" disabled={busy} className="min-h-14">
            Ask them
          </Button>
        </div>
        <p className="mt-3 text-small">
          An admin can do everything on this page, also remove other admins.
        </p>
        <Problem>{error}</Problem>
      </form>
    </Section>
  );
}

const row =
  "border-b border-ink/15 transition-colors hover:border-ink [&>div]:min-h-18";

function AdminRow({
  admin: { id, email, since },
  isMe,
}: {
  admin: Props["admins"][number];
  isMe: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const { error, busy, run } = useChange();
  return (
    <li aria-label={email} className={row}>
      <div className="flex items-center gap-4 py-2.5">
        <strong className="min-w-0 grow truncate">{email}</strong>
        <span className="text-muted max-md:hidden">
          Since <When at={since} />
        </span>
        {isMe ? (
          <span className="px-4.5">You</span>
        ) : (
          <Button
            look="quiet"
            aria-expanded={asking}
            onClick={() => setAsking(!asking)}
          >
            Remove
          </Button>
        )}
      </div>
      {asking && (
        <Fold>
          <div className="flex flex-wrap items-center gap-2 pt-1 pb-6">
            <p className="grow">
              {email} is signed out at once and can't come back in.
            </p>
            <Button disabled={busy} onClick={() => run(() => removeAdmin(id))}>
              Remove this admin
            </Button>
          </div>
        </Fold>
      )}
      <Problem>{error}</Problem>
    </li>
  );
}

function InviteRow({ invite }: { invite: Props["invites"][number] }) {
  const { id, email, token, until } = invite;
  const [copied, setCopied] = useState(false);
  const { error, busy, run } = useChange();
  return (
    <li aria-label={email} className={row}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
        <span className="min-w-0 grow basis-60">
          <strong className="block truncate">{email}</strong>
          <span className="text-muted">
            Asked by email. The link works until <When at={until} time />
          </span>
        </span>
        <Button
          look="quiet"
          onClick={async () => {
            const link = `${window.location.origin}/office/join#${token}`;
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy the link"}
        </Button>
        <Button
          look="quiet"
          disabled={busy}
          onClick={() => run(() => withdrawInvite(id))}
        >
          Take it back
        </Button>
      </div>
      <Problem>{error}</Problem>
    </li>
  );
}
