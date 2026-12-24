"use client";

import Image from "next/image";
import { type DragEvent, useRef, useState } from "react";
import { Button } from "@/components/button";
import { MOST_PHOTOS, PHOTO_TYPES } from "@/lib/goods";
import { useFlip } from "@/motion/use-flip";
import { PriceTag } from "./price-tag";
import type { usePhotos } from "./use-photos";

const THUMB_DRAG_TYPE = "application/x-market-photo";
/** Readable on every shop's colour. */
const onShop = "bg-[rgb(127_127_127/0.3)]! hover:bg-[rgb(127_127_127/0.45)]!";
const thumb =
  "relative size-18 flex-none overflow-hidden rounded-card-inner transition-transform duration-300 ease-settle hover:-translate-y-1";

type Props = ReturnType<typeof usePhotos> & {
  /** For the tag, as the customer will read it. */
  price: string;
  name: string;
};

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

/** The left half of the form. The whole side takes photos that are dropped on it. */
export function PhotoSide(props: Props) {
  const { photos, current, show, add, move, remove, price, name } = props;
  const [over, setOver] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  const flip = useFlip(row);
  const at = current ? photos.indexOf(current) : -1;

  return (
    <section
      aria-label="Photos"
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setOver(false);
        add(event.dataTransfer.files);
      }}
      className="relative flex min-w-0 flex-[1_1_380px] flex-col bg-(--shop) text-(--on-shop)"
    >
      {current ? (
        <>
          <div className="relative h-[min(104vw,800px)] flex-none overflow-hidden">
            <Image
              key={current.key}
              src={current.src}
              alt={name}
              fill
              priority
              unoptimized={current.src.startsWith("blob:")}
              sizes="(width >= 860px) 50vw, 100vw"
              draggable={false}
              className={
                current.isCutout
                  ? "object-contain px-8 pt-24 pb-8"
                  : "object-cover"
              }
            />
            <PriceTag price={price} name={name} />
          </div>
          <div className="px-[clamp(16px,3vw,32px)] pt-4 pb-6">
            <ul
              ref={row}
              aria-label="Your photos, in order"
              className="flex flex-wrap gap-2.5"
            >
              {photos.map((photo, i) => (
                <li key={photo.key}>
                  <button
                    type="button"
                    draggable
                    aria-label={`Photo ${i + 1}${i ? "" : ", shown first"}`}
                    aria-pressed={photo === current}
                    onClick={() => show(photo.key)}
                    onDragStart={(event) =>
                      event.dataTransfer.setData(THUMB_DRAG_TYPE, photo.key)
                    }
                    onDragOver={(event) => {
                      if (event.dataTransfer.types.includes(THUMB_DRAG_TYPE))
                        event.preventDefault();
                    }}
                    onDrop={(event) => {
                      const key = event.dataTransfer.getData(THUMB_DRAG_TYPE);
                      if (!key) return;
                      event.preventDefault();
                      flip(() => move(key, i));
                    }}
                    className={`${thumb} block cursor-grab bg-(--tint) aria-pressed:shadow-[0_0_0_3px_var(--shop),0_0_0_6px_var(--on-shop)]`}
                  >
                    <Image
                      src={photo.src}
                      alt=""
                      fill
                      unoptimized={photo.src.startsWith("blob:")}
                      sizes="72px"
                      draggable={false}
                      className={`${photo.isCutout ? "object-contain p-1.5" : "object-cover"} transition-opacity ${photo.url ? "" : "opacity-50"}`}
                    />
                  </button>
                </li>
              ))}
              {photos.length < MOST_PHOTOS && (
                <li>
                  <PickPhotos
                    onPick={add}
                    className={`${thumb} grid place-items-center text-center text-small leading-tight font-semibold ${onShop}`}
                  >
                    Add
                    <br />
                    more
                  </PickPhotos>
                </li>
              )}
            </ul>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <p className="flex-[1_1_220px]">
                {at < 1 && "Customers see this one first. "}
                {photos.length > 1 && (
                  <>
                    <span className="pointer-coarse:hidden">
                      Drag photos to change their order.
                    </span>
                    {at < 1 && (
                      <span className="pointer-fine:hidden">
                        Press another one to put it first.
                      </span>
                    )}
                  </>
                )}
              </p>
              {at > 0 && (
                <Button
                  look="quiet"
                  className={onShop}
                  onClick={() => flip(() => move(current.key, 0))}
                >
                  Put it first
                </Button>
              )}
              <Button
                look="quiet"
                className={onShop}
                onClick={() => flip(() => remove(current.key))}
              >
                Remove
              </Button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex h-[min(104vw,100svh,800px)] min-h-110 flex-col justify-end px-[clamp(20px,4vw,48px)] pt-30 pb-8">
          <h2 className="max-w-[11ch] text-[clamp(40px,5vw,68px)] leading-[0.98] font-extrabold tracking-[-0.03em]">
            Drop your photos here
          </h2>
          <p className="mt-4 mb-6 max-w-[38ch] text-[19px]">
            Show the whole thing first, then the details. Daylight and a plain
            wall are enough.
          </p>
          <PickPhotos
            onPick={add}
            className="relative inline-flex min-h-14 items-center self-start rounded-full bg-(--on-shop) px-7 text-[19px] font-semibold text-(--shop) transition hover:opacity-85 active:scale-97"
          >
            Choose photos
          </PickPhotos>
        </div>
      )}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-3 rounded-card border-4 border-dashed border-(--on-shop) transition-opacity ${over ? "" : "opacity-0"}`}
      />
    </section>
  );
}

type PickProps = {
  onPick: (files: Iterable<File>) => void;
  className: string;
  children: React.ReactNode;
};

function PickPhotos({ onPick, className, children }: PickProps) {
  return (
    <label
      className={`cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--on-shop) ${className}`}
    >
      <span>{children}</span>
      <input
        type="file"
        accept={PHOTO_TYPES.join()}
        multiple
        onChange={({ target }) => {
          // Copied first, because clearing the field empties its list too.
          onPick([...(target.files ?? [])]);
          target.value = "";
        }}
        className="sr-only"
      />
    </label>
  );
}
