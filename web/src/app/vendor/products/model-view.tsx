"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Turn } from "@/components/product/product-3d";
import { canUse3D } from "@/three/can-use-3d";

const Product3D = dynamic(() => import("@/components/product/product-3d"), {
  ssr: false,
});

type Props = {
  src: string;
  name: string;
  /** Gives a small picture of it, once it is there. */
  onPicture: (picture: string | undefined) => void;
  /** The file can't be read. */
  onBroken: () => void;
};

/** The vendor's 3D file, turning under the hand as it will for customers. */
export function ModelView({ src, name, onPicture, onBroken }: Props) {
  const [can, setCan] = useState(true);
  const [live, setLive] = useState(false);
  const turn = useRef<Turn>(null);
  useEffect(() => setCan(canUse3D()), []);
  const onLive = useCallback(
    (is: boolean) => {
      setLive(is);
      if (is) onPicture(turn.current?.picture());
    },
    [onPicture],
  );

  return (
    <div className="absolute inset-0 bg-(--tint) text-ink">
      {can && (
        // Clear of the bar above and the words below.
        <div className="absolute inset-x-0 top-19 bottom-12">
          <Product3D
            model={src}
            label={`${name} in 3D. Drag to turn.`}
            live={live}
            onLive={onLive}
            onBroken={(isFile) => (isFile ? onBroken() : setCan(false))}
            turn={turn}
          />
        </div>
      )}
      <p className="pointer-events-none absolute inset-x-6 bottom-4 text-center font-semibold">
        {can
          ? live
            ? "Drag to turn it, as customers will"
            : "Opening your 3D file"
          : "This device can’t show 3D. Customers with one that can will see it."}
      </p>
    </div>
  );
}
