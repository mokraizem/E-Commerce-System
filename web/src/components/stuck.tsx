"use client";

import { useEffect, useState } from "react";
import { Button, buttonLook } from "./button";

const LAST = "loaded-again";
const A_WHILE = 30_000;

/** Loads the page again, but not over and over. Says whether it does. */
export function loadAgain() {
  try {
    const last = Number(sessionStorage.getItem(LAST));
    if (Date.now() - last < A_WHILE) return false;
    sessionStorage.setItem(LAST, String(Date.now()));
  } catch {
    // Without storage it can't know, so it leaves the choice to the visitor.
    return false;
  }
  location.reload();
  return true;
}

/** Shown when a page breaks. Right after a new version of the market, an open page can miss parts of the old one, and loading it again helps. So that happens by itself first. */
export function Stuck({ error }: { error: unknown }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    console.error(error);
    setShown(!loadAgain());
  }, [error]);

  return (
    <main className="grid min-h-svh place-content-center gap-7 bg-paper px-5 md:px-8 text-ink">
      {shown && (
        <>
          <div>
            <h1 className="text-display text-balance">This shutter is stuck</h1>
            <p role="alert" className="mt-4 max-w-[44ch] text-[19px]">
              The page did not open, and that is our fault. Your bag and your
              account are still here. Try once more, or go back to the street.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-14!" onClick={() => location.reload()}>
              Try again
            </Button>
            {/* A plain link, because it also has to work when the page itself is broken. */}
            <a href="/" className={`${buttonLook("quiet")} min-h-14! px-6!`}>
              Market street
            </a>
          </div>
        </>
      )}
    </main>
  );
}
