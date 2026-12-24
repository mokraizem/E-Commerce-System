"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { plural } from "@/lib/market";
import { useSignInWindow } from "@/lib/sign-in-window";
import { Contents } from "./contents";
import { Steps } from "./steps";
import { useFreshBag } from "./use-fresh-bag";

export function BagPage({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const { parcels, later, loaded, isReady } = useFreshBag();
  const openSignIn = useSignInWindow((w) => w.open);
  const wantsToPay = useRef(false);

  function pay() {
    if (signedIn) return router.push("/bag/pay");
    wantsToPay.current = true;
    openSignIn();
  }

  // Whoever signed in to pay goes straight on to it.
  useEffect(() => {
    if (signedIn && wantsToPay.current) router.push("/bag/pay");
  }, [signedIn, router]);

  return (
    <>
      <Steps now="bag" onPay={isReady ? pay : undefined} />
      <h1 className="mt-4 mb-10 text-display text-balance">
        {parcels.length
          ? `${plural(parcels.length, "parcel")} on the way to one door`
          : "Your bag"}
      </h1>
      {loaded && (
        <Contents
          parcels={parcels}
          later={later}
          isReady={isReady}
          onPay={pay}
        />
      )}
    </>
  );
}
