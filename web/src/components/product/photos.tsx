"use client";

import Image from "next/image";
import { type PointerEvent, useState } from "react";

/** Photos of a product. Point at one to look closer, press it to stay close. */
export function Photos({ images, name }: { images: string[]; name: string }) {
  const [shown, setShown] = useState(0);
  const [close, setClose] = useState(false);
  const [look, setLook] = useState("50% 50%");
  const image = images[shown];

  const onPointerMove = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    setLook(`${x}% ${y}%`);
  };

  if (!image) return <div className="aspect-square w-full" />;
  return (
    <div className="flex w-full max-w-160 flex-col gap-3">
      <button
        type="button"
        aria-pressed={close}
        aria-label={close ? `${name}, see all of it` : `${name}, look closer`}
        onClick={() => setClose(!close)}
        onPointerMove={onPointerMove}
        className={`group relative aspect-square w-full overflow-hidden rounded-sheet ${close ? "cursor-zoom-out" : "cursor-zoom-in"}`}
      >
        <Image
          key={image}
          src={image}
          alt=""
          fill
          priority
          sizes="(width >= 768px) 640px, 100vw"
          draggable={false}
          style={{ transformOrigin: look }}
          className={`object-cover transition-[scale] duration-500 ${close ? "scale-240" : "pointer-fine:group-hover:scale-112"}`}
        />
      </button>
      {images.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {images.map((address, i) => (
            <button
              key={address}
              type="button"
              aria-label={`Photo ${i + 1} of ${images.length}`}
              aria-pressed={i === shown}
              onClick={() => setShown(i)}
              onPointerEnter={({ pointerType }) =>
                pointerType === "mouse" && setShown(i)
              }
              className="relative size-18 overflow-hidden rounded-2xl opacity-70 transition hover:opacity-100 aria-pressed:opacity-100 aria-pressed:shadow-[0_0_0_3px_currentColor]"
            >
              <Image
                src={address}
                alt=""
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
