"use client";

import { useDragControls } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { Button } from "@/components/button";
import { dollars } from "@/lib/market";
import {
  contentsOf,
  promiseOf,
  type ShopOrder,
  type Stage,
  stages,
} from "@/lib/orders";
import { useHere } from "@/lib/use-here";

const steps: Partial<Record<Stage, string>> = {
  packed: "Mark as packed",
  sent: "Hand to courier",
};
const spring = { type: "spring", bounce: 0.22, duration: 0.5 } as const;

/** The column under the mouse. */
function stageAt({ clientX, clientY }: PointerEvent) {
  const column = document
    .elementsFromPoint(clientX, clientY)
    .find((el) => el instanceof HTMLElement && el.dataset.stage);
  const { stage } = (column as HTMLElement | undefined)?.dataset ?? {};
  return stages.find((s) => s === stage);
}

const nameOf = (country: string) => {
  try {
    return new Intl.DisplayNames("en", { type: "region" }).of(
      country.toUpperCase(),
    );
  } catch {
    return country;
  }
};

type Props = {
  order: ShopOrder;
  /** What comes after this column. */
  next?: Stage;
  isOpen: boolean;
  onOpen: () => void;
  onOver: (stage?: Stage) => void;
  onMove: (to: Stage) => void;
  /** Like a move, but by button. */
  onPress: (to: Stage) => void;
};

export function OrderCard({
  order,
  next,
  isOpen,
  onOpen,
  onOver,
  onMove,
  onPress,
}: Props) {
  const { id, number, stage, address, total, items } = order;
  const here = useHere();
  const controls = useDragControls();
  const canDrag = stage !== "sent";
  const image = items.find((i) => i.image)?.image;

  return (
    <m.li
      id={id}
      layoutId={id}
      transition={spring}
      drag={canDrag}
      dragControls={controls}
      // A finger scrolls the page, so only a mouse or pen picks a card up.
      dragListener={false}
      dragSnapToOrigin
      dragMomentum={false}
      whileDrag={{ scale: 1.03, rotate: -1.5, zIndex: 10 }}
      onPointerDown={(event) => {
        const isControl = (event.target as Element).closest(
          "button, [data-address]",
        );
        if (canDrag && event.pointerType !== "touch" && !isControl)
          controls.start(event);
      }}
      onDrag={(event) => onOver(stageAt(event as PointerEvent))}
      onDragEnd={(event) => {
        const to = stageAt(event as PointerEvent);
        onOver();
        if (to) onMove(to);
      }}
      onDoubleClick={(event) => {
        if (!(event.target as Element).closest("button, [data-address]"))
          onOpen();
      }}
      // Motion corrects the corners while it moves, if they are set here.
      style={{ borderRadius: 20 }}
      className={`relative bg-field px-4 py-3.5 text-ink select-none ${canDrag ? "pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing" : ""}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-15 flex-none place-items-center overflow-hidden rounded-xl bg-white">
          {image && (
            <Image
              src={image}
              alt=""
              width={120}
              height={120}
              draggable={false}
              className="size-full object-contain"
            />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block leading-[1.25] wrap-anywhere">
            {contentsOf(order)}
          </strong>
          {promiseOf(order, here)}
        </div>
      </div>
      {isOpen && (
        <p
          data-address
          className="mt-3 border-t border-ink/15 pt-3 wrap-anywhere select-text"
        >
          Order {number}, {dollars(total)} with delivery
          <br />
          {address.name}
          <br />
          {address.street}
          <br />
          {address.city}
          <br />
          {nameOf(address.country)}
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {next && (
          <Button look="quiet" onClick={() => onPress(next)}>
            {steps[next]}
          </Button>
        )}
        <Button
          look="quiet"
          aria-expanded={isOpen}
          onClick={onOpen}
          className="first:-ml-4.5 bg-transparent! underline underline-offset-4 hover:bg-ink/8!"
        >
          Address
        </Button>
        {/* Dragging it back does the same. */}
        {isOpen && stage === "packed" && (
          <Button
            look="quiet"
            onClick={() => onPress("waiting")}
            className="bg-transparent! underline underline-offset-4 hover:bg-ink/8!"
          >
            Not packed yet
          </Button>
        )}
      </div>
    </m.li>
  );
}
