import * as m from "motion/react-m";
import Image from "next/image";
import {
  type CSSProperties,
  type SubmitEvent,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  MESSAGE_LENGTH,
  MOST_ANSWERS,
  type Note,
  type Talk,
  type Thing,
} from "@/lib/messages";
import { useMoment } from "@/lib/use-here";
import { Button } from "../button";
import type { Person } from "./messages";

const SENDING = "sending";
const DRAG_TYPE = "application/x-market-thing";
const AWAY = "We can't reach the market right now. Try again soon.";

type Sent = Promise<{ error?: string }>;

export type ConversationProps = {
  talk: Talk;
  person: Person;
  side: "customer" | "shop";
  /** The colours of the shop. */
  paint?: CSSProperties;
  onSend: (to: string, message: { text: string; thing?: string }) => Sent;
  /** What a shop keeps to use again, and how to change that. */
  answers?: string[];
  onAnswers?: (answers: string[]) => Sent;
};

export function Conversation({
  talk,
  person,
  side,
  paint = person.paint,
  onSend,
  answers = [],
  onAnswers,
}: ConversationProps) {
  const isShop = side === "shop";
  const { shop, name, order, things, is_open } = talk;
  // What you send is there at once, before the market has it.
  const [notes, addNote] = useOptimistic(talk.notes, (all, note: Note) => [
    ...all,
    note,
  ]);
  const other = isShop ? name : shop.name;
  const [text, setText] = useState("");
  const [thing, setThing] = useState<Thing>();
  const [error, setError] = useState("");
  const [isOver, setOver] = useState(false);
  const [isSorting, setSorting] = useState(false);
  const [busy, start] = useTransition();
  const list = useRef<HTMLOListElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const moment = useMoment();
  const newest = notes.at(-1)?.id;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new message is always in sight
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newest]);

  function send(event: SubmitEvent) {
    event.preventDefault();
    if (!text.trim() && !thing) return setError("Write your message first.");
    const message = { text: text.trim(), thing: thing?.id };
    setText("");
    setThing(undefined);
    start(async () => {
      addNote({
        id: SENDING,
        mine: true,
        text: message.text,
        thing: thing ?? null,
        at: new Date().toISOString(),
      });
      const { error } = await onSend(person.id, message).catch(() => ({
        error: AWAY,
      }));
      setError(error ?? "");
      if (!error) return;
      // Nothing is lost when it didn't arrive.
      setText((typed) => typed || text);
      setThing((shown) => shown ?? thing);
    });
  }
  const saveAnswers = (next: string[]) =>
    start(async () => {
      const answer = await onAnswers?.(next).catch(() => ({ error: AWAY }));
      setError(answer?.error ?? "");
    });

  return (
    <section
      aria-label={`Messages with ${other}`}
      style={paint}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const dropped = event.dataTransfer.getData(DRAG_TYPE);
        setThing(things.find((t) => t.id === dropped) ?? thing);
      }}
      className="flex min-w-0 grow-999 basis-140 flex-col max-md:basis-full"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card bg-(--tint) px-5 py-4">
        <p className="flex-[1_1_220px] leading-[1.35]">
          <strong className="block text-[19px]">
            {order
              ? `Order ${order}`
              : isShop
                ? "Looking at your shop"
                : "Before you buy"}
          </strong>
          {things.length > 0 && (
            <>
              <span className="pointer-coarse:hidden">
                Drag something into your message to show which one you mean.
              </span>
              <span className="pointer-fine:hidden">
                Press something to show which one you mean.
              </span>
            </>
          )}
        </p>
        <ul className="flex flex-wrap gap-2.5">
          {things.map((one) => (
            <li key={one.id}>
              <button
                type="button"
                draggable
                aria-label={`Show ${one.name} in the message`}
                title={one.name}
                onDragStart={(event) => {
                  event.dataTransfer.setData(DRAG_TYPE, one.id);
                  event.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => {
                  setThing(one);
                  field.current?.focus();
                }}
                className="block transition-transform duration-350 ease-settle hover:-translate-y-2 focus-visible:-translate-y-2 pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing"
              >
                <Picture thing={one} className="size-17" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ol
        ref={list}
        className="mt-2 flex max-h-[max(380px,58vh)] min-h-70 grow flex-col gap-3.5 overflow-y-auto overscroll-contain py-7 [scrollbar-width:thin] before:mt-auto"
      >
        {!notes.length && (
          <li className="text-lead text-muted">
            Ask {other} anything about what is on the counter.
          </li>
        )}
        {notes.map((note) => (
          <m.li
            key={note.id}
            // The saved one takes the place of the one on its way, without moving again.
            initial={
              note.mine && note.id !== SENDING ? false : { opacity: 0, y: 24 }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
            className={`max-w-[min(520px,88%)] ${note.mine ? "self-end" : "self-start"}`}
          >
            <div
              className={`rounded-card px-5 py-3.5 text-[19px] leading-[1.4] wrap-anywhere whitespace-pre-line ${note.mine ? "bg-fill" : isShop ? "bg-[light-dark(#fff0b5,#544a1c)]" : "bg-(--tint)"}`}
            >
              {note.thing && (
                <span className="-ml-1.5 flex items-center gap-3 text-body font-semibold not-last:mb-2.5">
                  <Picture thing={note.thing} className="size-16" />
                  {note.thing.name}
                </span>
              )}
              {note.text && <span>{note.text}</span>}
            </div>
            <div
              className={`flex min-h-7.5 flex-wrap items-center gap-x-2.5 px-3 text-small text-muted ${note.mine ? "justify-end" : ""}`}
            >
              <time dateTime={note.at}>{moment(note.at)}</time>
              {onAnswers &&
                note.mine &&
                note.text &&
                !answers.includes(note.text) &&
                answers.length < MOST_ANSWERS && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveAnswers([...answers, note.text])}
                    className="min-h-11 text-ink underline underline-offset-3"
                  >
                    Keep as a ready answer
                  </button>
                )}
            </div>
          </m.li>
        ))}
      </ol>
      {answers.length > 0 && (
        // biome-ignore lint/a11y/useSemanticElements: these are buttons, not fields
        <div
          role="group"
          aria-label="Ready answers"
          className="mb-3 flex flex-wrap gap-1.5"
        >
          {answers.map((answer) => (
            <Button
              key={answer}
              look="quiet"
              title={answer}
              disabled={isSorting && busy}
              onClick={() => {
                if (isSorting)
                  return saveAnswers(answers.filter((a) => a !== answer));
                setText(answer);
                field.current?.focus();
              }}
              className={`max-w-90 truncate max-sm:max-w-full ${isSorting ? "line-through" : ""}`}
            >
              {answer}
            </Button>
          ))}
          <button
            type="button"
            aria-pressed={isSorting}
            onClick={() => setSorting(!isSorting)}
            className="min-h-11 px-3 underline underline-offset-4"
          >
            {isSorting ? "Done" : "Remove some"}
          </button>
        </div>
      )}
      {is_open ? (
        <form
          noValidate
          onSubmit={send}
          className={`rounded-sheet bg-fill p-3 outline-3 outline-transparent transition-[outline-color] ${isOver ? "outline-focus" : ""}`}
        >
          {thing && (
            <div className="flex items-center gap-3 px-1 pt-1 pb-3">
              <Picture thing={thing} className="size-16" />
              <strong className="min-w-0 flex-1 wrap-anywhere">
                {thing.name}
              </strong>
              <Button look="quiet" onClick={() => setThing(undefined)}>
                Leave it out
              </Button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <span className="field block min-w-0 flex-1 py-3.5">
              <textarea
                ref={field}
                aria-label="Your message"
                placeholder="Your message"
                rows={1}
                maxLength={MESSAGE_LENGTH}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setError("");
                }}
                onKeyDown={(event) => {
                  // As in every chat. Shift starts a new line.
                  if (
                    event.key !== "Enter" ||
                    event.shiftKey ||
                    event.nativeEvent.isComposing ||
                    matchMedia("(pointer: coarse)").matches
                  )
                    return;
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }}
                className="block max-h-[30vh] w-full resize-none px-6 leading-[1.4] [field-sizing:content] max-sm:px-4.5"
              />
            </span>
            <Button
              type="submit"
              disabled={busy}
              className="min-h-14 text-[19px]"
            >
              Send
            </Button>
          </div>
        </form>
      ) : (
        <p className="rounded-card bg-fill px-5 py-4 text-lead">
          {isShop
            ? "Your shop is paused, so nobody can write right now."
            : `${other} is not open right now, so it can't get messages.`}
        </p>
      )}
      <p
        role="alert"
        className="mx-3 mt-3 font-semibold text-alert empty:hidden"
      >
        {error}
      </p>
      <p className="mx-3 mt-3 text-small text-muted">
        {isShop
          ? `${other} gets an email with your answer. You never see each other's email address.`
          : "You get an email when the shop answers. It never sees your email address."}
      </p>
    </section>
  );
}

function Picture({ thing, className }: { thing: Thing; className: string }) {
  return thing.image ? (
    <Image
      src={thing.image}
      alt=""
      width={160}
      height={160}
      draggable={false}
      className={`flex-none rounded-card-inner bg-white object-cover ${className}`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-card-inner bg-white font-bold text-[#15181a] ${className}`}
    >
      {thing.name.slice(0, 1)}
    </span>
  );
}
