import { LayoutGroup } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Button, buttonLook } from "@/components/button";
import { TextArea } from "@/components/text-field";
import { money } from "@/lib/market";
import {
  nameOf,
  type ReturnedThing,
  reasons,
  type ShopReturn,
  sumOf,
} from "@/lib/returns";
import { firstName } from "./returns";

const DRAG_TYPE = "application/x-market-return";
const spring = { type: "spring", bounce: 0.2, duration: 0.5 } as const;

type Place = "sell" | "aside";
type Props = {
  box: ShopReturn;
  busy: boolean;
  onReceive: () => void;
  onSettle: (places: Record<string, Place>) => Promise<boolean>;
  onDispute: (text: string) => Promise<boolean>;
};

/** What is in one box, where the shop puts it, and the money that goes back. */
export function OpenBox({ box, busy, onReceive, onSettle, onDispute }: Props) {
  const { state, items, currency, post, goods, cash } = box;
  const [places, setPlaces] = useState<Record<string, Place>>({});
  const [isArguing, setArguing] = useState(false);
  const first = firstName(box);
  const isHere = state === "here";
  const next = items.find((i) => !places[i.id]);
  const sum = money(sumOf(box), currency);

  const put = (place: Place, id = next?.id) => {
    if (id && items.some((i) => i.id === id))
      setPlaces({ ...places, [id]: place });
  };
  const takeBack = (id: string) => {
    const { [id]: _, ...others } = places;
    setPlaces(others);
  };
  const shelf = (place: Place) => ({
    things: items.filter((i) => places[i.id] === place),
    canPut: !!next,
    onPut: (id?: string) => put(place, id),
    onTakeBack: takeBack,
  });

  return (
    <LayoutGroup>
      <section
        aria-label="The open box"
        className="page-width flex flex-wrap gap-x-14 gap-y-9 pt-13"
      >
        <ul className="flex min-w-0 flex-[1_1_420px] flex-col gap-10 max-sm:basis-full">
          {items.map((item) => (
            <li key={item.id}>
              <h2 className="text-[32px] leading-[1.1] font-bold tracking-[-0.02em] text-balance wrap-anywhere">
                {nameOf(item)}
              </h2>
              <div className="mt-5 flex flex-wrap gap-5">
                <span className="size-47.5 flex-none">
                  {places[item.id] ? (
                    <span className="grid size-full place-items-center rounded-card border-2 border-dashed border-ink/25 text-muted">
                      Unpacked
                    </span>
                  ) : (
                    <Thing item={item} canDrag={isHere} large />
                  )}
                </span>
                <div className="min-w-0 flex-[1_1_180px]">
                  <strong className="text-[19px]">
                    {reasons[item.reason]}
                  </strong>
                  {item.note && (
                    <p className="mt-1.5 text-[19px] leading-[1.4] wrap-anywhere">
                      {item.note}
                    </p>
                  )}
                  {item.photo && (
                    <a
                      href={item.photo}
                      target="_blank"
                      className="mt-3.5 block w-fit transition-transform duration-350 ease-settle hover:scale-104"
                      rel="noopener"
                    >
                      <Image
                        src={item.photo}
                        alt={`Photo from ${first}`}
                        width={240}
                        height={180}
                        className="h-22.5 w-30 rounded-card-inner bg-fill object-cover"
                      />
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
          <li>
            <Link
              href={`/vendor/messages?with=${encodeURIComponent(box.customer)}`}
              className={buttonLook("quiet")}
            >
              Write to {first}
            </Link>
          </li>
        </ul>
        <div className="min-w-0 flex-[1_1_480px] max-sm:basis-full">
          {isHere ? (
            <div className="flex flex-wrap gap-3.5">
              <Shelf
                {...shelf("sell")}
                name="Back on the counter"
                text="You have more to sell again."
                className="bg-(--shop) text-(--on-shop)"
                top={
                  <span
                    aria-hidden="true"
                    className="block h-6.5 bg-[repeating-linear-gradient(90deg,#fff_0_28px,var(--stripe)_28px_56px)] [--stripe:color-mix(in_srgb,var(--shop)_70%,#fff)]"
                  />
                }
              />
              <Shelf
                {...shelf("aside")}
                name="Set aside"
                text="Broken or worn. Your stock stays as it is."
                className="bg-fill"
              />
            </div>
          ) : state === "asked" ? (
            <Answer
              box={box}
              busy={busy}
              onSend={onDispute}
              title={box.question ?? "The market is looking at this box"}
            />
          ) : (
            <>
              <p className="mb-5 max-w-[36ch] text-lead">
                {state === "sent"
                  ? `${first} sent this box. Press the button when it reaches you.`
                  : `${first} has not sent this box yet. You don't have to do anything.`}
              </p>
              <Button
                disabled={busy}
                onClick={onReceive}
                className="min-h-14 text-[19px]"
              >
                The box is here
              </Button>
            </>
          )}
        </div>
      </section>
      {isHere && (
        <section aria-label="Money" className="page-width pt-7">
          <div className="flex scheme-light flex-wrap items-center gap-x-6 gap-y-4 rounded-sheet bg-sun p-7 text-[#16140a] max-sm:p-5">
            <p className="flex-[1_1_380px] text-lead max-sm:basis-full">
              <strong>
                {first} gets {sum} back
              </strong>
              <br />
              {post > 0
                ? `${money(goods, currency)} for the goods and ${money(post, currency)} for the courier. `
                : `The courier was ${first}'s own cost. `}
              {cash
                ? `You got cash for it, so give it to ${first} yourself. Our commission on it comes off what you owe.`
                : "Our commission goes back to you."}
            </p>
            <Button
              disabled={busy || !!next}
              onClick={() => onSettle(places)}
              className="min-h-14 text-[19px]"
            >
              {next
                ? "Unpack it first"
                : cash
                  ? `I give ${sum} back`
                  : `Give ${sum} back`}
            </Button>
            <Button
              look="quiet"
              aria-expanded={isArguing}
              onClick={() => setArguing(!isArguing)}
              className="min-h-14 px-6"
            >
              Something isn't right
            </Button>
            {isArguing && (
              <Write
                label="What did you find? The market reads this and decides."
                placeholder="The box was empty"
                button="Let the market decide"
                busy={busy}
                onSend={onDispute}
              />
            )}
          </div>
        </section>
      )}
    </LayoutGroup>
  );
}

type ThingProps = { item: ReturnedThing; canDrag?: boolean; large?: boolean };

/** It flies to its new place, because it is the same thing there. */
function Thing({ item, canDrag, large }: ThingProps) {
  return (
    <m.span
      layoutId={item.id}
      transition={spring}
      style={{ borderRadius: large ? 28 : 16 }}
      className="relative block size-full overflow-hidden bg-white"
    >
      {item.image && (
        <Image
          src={item.image}
          alt={large ? nameOf(item) : ""}
          width={400}
          height={400}
          draggable={canDrag}
          onDragStart={(event) => {
            event.dataTransfer.setData(DRAG_TYPE, item.id);
            event.dataTransfer.effectAllowed = "move";
          }}
          className={`size-full object-cover ${canDrag ? "pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing" : ""}`}
        />
      )}
    </m.span>
  );
}

type ShelfProps = {
  name: string;
  text: string;
  className: string;
  top?: ReactNode;
  things: ReturnedThing[];
  canPut: boolean;
  onPut: (id?: string) => void;
  onTakeBack: (id: string) => void;
};

function Shelf(props: ShelfProps) {
  const { name, text, className, top, things, canPut } = props;
  const [isOver, setOver] = useState(false);
  return (
    <section
      aria-label={name}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        props.onPut(event.dataTransfer.getData(DRAG_TYPE));
      }}
      className={`flex min-h-62.5 flex-[1_1_200px] flex-col overflow-hidden rounded-card transition-transform duration-300 ease-settle ${isOver ? "scale-103" : ""} ${className}`}
    >
      {top}
      <div className="px-5.5 pt-4.5">
        <strong className="text-lead leading-[1.2]">{name}</strong>
        <p className="mt-1 leading-[1.4]">{text}</p>
      </div>
      <div className="mt-auto flex flex-wrap items-end gap-2.5 px-5.5 pt-4 pb-5.5">
        {things.map((item) => (
          <button
            key={item.id}
            type="button"
            title="Put it back in the box"
            aria-label={`Put ${nameOf(item)} back in the box`}
            onClick={() => props.onTakeBack(item.id)}
            className="size-21 flex-none"
          >
            <Thing item={item} />
          </button>
        ))}
        {canPut && (
          <button
            type="button"
            onClick={() => props.onPut()}
            className="min-h-11 rounded-full bg-current/14 px-4.5 font-semibold transition hover:bg-current/24 active:scale-97"
          >
            Put it here
          </button>
        )}
      </div>
    </section>
  );
}

type AnswerProps = {
  box: ShopReturn;
  busy: boolean;
  title: string;
  onSend: (text: string) => Promise<boolean>;
};

/** While the market decides, the shop can answer what it asks. */
function Answer({ box, busy, title, onSend }: AnswerProps) {
  return (
    <div className="rounded-sheet bg-fill p-7 max-sm:p-5">
      <h3 className="text-2xl leading-[1.2] font-bold tracking-[-0.01em] wrap-anywhere">
        {title}
      </h3>
      {box.claim && (
        <p className="mt-3 whitespace-pre-line wrap-anywhere">
          You wrote: {box.claim}
        </p>
      )}
      {box.question ? (
        <div className="mt-5">
          <Write
            label="Your answer"
            button="Send the answer"
            busy={busy}
            onSend={onSend}
          />
        </div>
      ) : (
        <p className="mt-3">You get an email when it is decided.</p>
      )}
    </div>
  );
}

type WriteProps = {
  label: string;
  button: string;
  placeholder?: string;
  busy: boolean;
  onSend: (text: string) => Promise<boolean>;
};

function Write({ label, button, placeholder, busy, onSend }: WriteProps) {
  const [text, setText] = useState("");
  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onSend(text)) setText("");
      }}
      className="flex flex-[1_1_100%] flex-wrap items-end gap-3"
    >
      <TextArea
        label={label}
        rows={1}
        maxLength={500}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="min-w-0 flex-[1_1_320px]"
      />
      <Button
        type="submit"
        disabled={busy || !text.trim()}
        className="min-h-14 text-[19px]"
      >
        {button}
      </Button>
    </form>
  );
}
