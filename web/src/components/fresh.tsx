"use client";

import { useEffect } from "react";
import { loadAgain } from "./stuck";

/** After a new version, the buttons of a page that was already open can ask for something that is gone. The server says so, and then the page loads again and works. */
export function Fresh() {
  useEffect(() => {
    const ask = window.fetch;
    window.fetch = async (...args) => {
      const answer = await ask(...args);
      if (answer.headers.get("x-nextjs-action-not-found")) loadAgain();
      return answer;
    };
    return () => {
      window.fetch = ask;
    };
  }, []);
  return null;
}
