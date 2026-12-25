"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Product, Shop } from "@/lib/market";
import { lookOf } from "@/lib/stalls";
import { Near } from "./near";
import { Stall } from "./stall";

const Stall3D = dynamic(() => import("./home/stall-3d"), { ssr: false });

/** A shop's stall with its goods. A still picture first, then one that can be turned by hand. */
export function TurningStall({
  shop,
  goods,
}: {
  shop: Shop;
  goods: Product[];
}) {
  const [live, setLive] = useState(false);
  return (
    <div className="relative">
      <span className={`block ${live ? "opacity-0" : ""}`}>
        <Stall
          awning={shop.awning}
          name={shop.name}
          goods={goods}
          closed={shop.closed}
          priority
        />
      </span>
      <Near className="absolute -inset-x-[18%] -top-[4%] bottom-0">
        <Stall3D
          color={lookOf(shop.awning).dot}
          name={shop.name}
          goods={goods}
          closed={shop.closed}
          live={live}
          onLive={setLive}
        />
      </Near>
    </div>
  );
}
