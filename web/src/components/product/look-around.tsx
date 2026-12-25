"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Chip } from "@/components/chip";
import { Near } from "@/components/near";
import { canUse3D } from "@/three/can-use-3d";
import type { Turn } from "./product-3d";

const Product3D = dynamic(() => import("./product-3d"), { ssr: false });

const ways = { turn: "Turn it", move: "Move it" };

type Props = { model: string; name: string; color?: string };

/** The product in 3D, to turn, move and look at from close by. Devices without 3D don't get this section. */
export function LookAround({ model, name, color }: Props) {
  const [can, setCan] = useState(false);
  const [live, setLive] = useState(false);
  const [way, setWay] = useState<keyof typeof ways>("turn");
  const view = useRef<Turn>(null);
  useEffect(() => setCan(canUse3D()), []);

  if (!can) return null;
  return (
    <section aria-label="3D view" className="pt-22">
      <div className="page-width">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="max-w-[16ch] text-title text-balance">
            Look at it from every side
          </h2>
          <p className="max-w-[40ch]">
            <span className="pointer-coarse:hidden">
              Drag to turn it. Hold Shift, or use the right mouse button, to
              move it. Ctrl and the wheel bring it closer.
            </span>
            <span className="pointer-fine:hidden">
              Turn it with one finger. Choose “Move it” to push it around, and
              use two fingers to bring it closer.
            </span>
          </p>
        </div>
        <Near className="relative mt-6 h-[min(62svh,680px)] overflow-hidden rounded-sheet bg-(--tint) max-sm:h-[56svh]">
          <Product3D
            model={model}
            label={`${name} in 3D`}
            color={color}
            live={live}
            onLive={setLive}
            turn={view}
            free={way}
          />
        </Near>
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {/* biome-ignore lint/a11y/useSemanticElements: a row of toggles, not form fields */}
          <div
            role="group"
            aria-label="What dragging does"
            className="mr-3 flex gap-1.5"
          >
            {Object.entries(ways).map(([id, words]) => (
              <Chip
                key={id}
                row="look-around"
                pressed={id === way}
                onPress={() => setWay(id as typeof way)}
              >
                {words}
              </Chip>
            ))}
          </div>
          <Button look="quiet" onClick={() => view.current?.zoom(1.4)}>
            Closer
          </Button>
          <Button look="quiet" onClick={() => view.current?.zoom(1 / 1.4)}>
            Further away
          </Button>
          <Button look="quiet" onClick={() => view.current?.reset()}>
            Start again
          </Button>
        </div>
      </div>
    </section>
  );
}
