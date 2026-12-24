"use client";

import { useState } from "react";

export function ClickCheck() {
  const [clicks, setClicks] = useState(0);
  return (
    <button
      type="button"
      onClick={() => setClicks(clicks + 1)}
      className="min-h-11 rounded-full bg-[#15181a] px-6 text-white"
    >
      Clicked {clicks} {clicks === 1 ? "time" : "times"}
    </button>
  );
}
