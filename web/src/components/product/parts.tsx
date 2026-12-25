"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Near } from "@/components/near";
import { countOf, useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import { money, type Product, whyNot } from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { prefersReducedMotion } from "@/motion/reduced-motion";

gsap.registerPlugin(ScrollTrigger);

const Product3D = dynamic(() => import("./product-3d"), { ssr: false });

type Props = {
  parts: Product[];
  name: string;
  image: string;
  model?: string;
  color?: string;
};

/** The product comes apart while you scroll, and each spare part can be bought. */
export function Parts({ parts, name, image, model, color }: Props) {
  const [apart, setApart] = useState(0);
  const [live, setLive] = useState(false);
  const section = useRef<HTMLElement>(null);
  const byHand = useRef(false);
  const slider = useId();
  const { items, add } = useBag();
  const canShop = useCanShop();
  const shop = parts[0]?.shop;

  useEffect(() => {
    if (!live) return;
    if (prefersReducedMotion()) return setApart(0.7);
    const scroll = ScrollTrigger.create({
      trigger: section.current,
      start: "top 70%",
      end: "center center",
      onUpdate: ({ progress }) => {
        if (!byHand.current) setApart(progress * 0.8);
      },
      onRefresh: ({ progress }) => {
        if (!byHand.current) setApart(progress * 0.8);
      },
    });
    return () => scroll.kill();
  }, [live]);

  if (!shop) return null;
  return (
    <section
      ref={section}
      aria-label="Spare parts"
      style={paintOf(shop)}
      className="overflow-hidden bg-(--shop) py-20 text-(--on-shop)"
    >
      <div className="page-width flex flex-wrap items-center gap-x-12 gap-y-6">
        <div className="grow-999 basis-130 max-sm:basis-full">
          <div className="relative aspect-5/3 max-sm:aspect-square">
            <span className={`absolute inset-[12%] ${live ? "opacity-0" : ""}`}>
              {image && (
                <Image
                  src={image}
                  alt=""
                  fill
                  sizes="600px"
                  className="object-contain"
                />
              )}
            </span>
            {model && (
              <Near className="absolute inset-0">
                <Product3D
                  model={model}
                  label={`${name}, taken apart. Drag to turn.`}
                  color={color}
                  apart={apart}
                  live={live}
                  onLive={setLive}
                />
              </Near>
            )}
          </div>
          {live && (
            <div className="[--color-field:color-mix(in_srgb,var(--on-shop)_24%,var(--shop))] [--color-ink:var(--on-shop)]">
              <label htmlFor={slider} className="font-semibold">
                Take it apart
              </label>
              <input
                id={slider}
                type="range"
                min={0}
                max={100}
                value={Math.round(apart * 100)}
                style={{ "--fill": `${apart * 100}%` } as object}
                onChange={(event) => {
                  byHand.current = true;
                  setApart(Number(event.target.value) / 100);
                }}
                className="w-full"
              />
            </div>
          )}
        </div>
        <div className="flex-[1_1_300px] max-sm:basis-full">
          <h2 className="text-[40px] leading-[1.05] font-bold tracking-[-0.02em]">
            Keep it for years
          </h2>
          <p className="mt-3 mb-3">
            Buy only the part that wore out, from {shop.name}.
          </p>
          <ul>
            {parts.map((part) => {
              const inBag = countOf(items, part.id);
              return (
                <li
                  key={part.id}
                  className="group flex items-center gap-4 py-2"
                >
                  <span className="grid size-16 flex-none place-items-center rounded-card-inner bg-white transition-transform duration-300 ease-settle group-hover:scale-110">
                    {part.image && (
                      <Image
                        src={part.image}
                        alt=""
                        width={128}
                        height={128}
                        className="size-13 object-contain"
                      />
                    )}
                  </span>
                  <span className="flex-1 leading-tight">
                    {part.name}
                    <br />
                    {money(part.price)}
                  </span>
                  {canShop && (
                    <button
                      type="button"
                      disabled={!!whyNot(part)}
                      onClick={() => add(part)}
                      aria-label={
                        whyNot(part) ? undefined : `Add ${part.name} to bag`
                      }
                      className="min-h-11 rounded-full bg-(--on-shop) px-4.5 font-semibold text-(--shop) transition hover:opacity-85 active:scale-97 disabled:opacity-50"
                    >
                      {whyNot(part) ?? (inBag ? `In bag, ${inBag}` : "Add")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
