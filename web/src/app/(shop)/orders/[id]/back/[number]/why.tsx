import * as m from "motion/react-m";
import { useState } from "react";
import { Chip } from "@/components/chip";
import { Stepper } from "@/components/stepper";
import { TextArea } from "@/components/text-field";
import { PHOTO_TYPES } from "@/lib/goods";
import { prepare, upload } from "@/lib/photo-tools";
import { NOTE_LENGTH, nameOf, type ReasonId, reasons } from "@/lib/returns";
import type { Chosen } from "./send-back";

const ids = Object.keys(reasons) as ReasonId[];

type Props = {
  chosen: Chosen;
  onChange: (part: Partial<Chosen>) => void;
  /** Sending waits for the photo. */
  onPhoto: (photo: Promise<string | undefined>) => void;
  onError: (message: string) => void;
};

/** Why one thing goes back. If it is the shop's fault, there is room for words and a photo. */
export function Why({ chosen, onChange, onPhoto, onError }: Props) {
  const { item, count, reason, note } = chosen;
  const [photo, setPhoto] = useState("");
  const name = nameOf({ ...item, count: 1 });

  async function send(file: File) {
    if (!PHOTO_TYPES.includes(file.type)) {
      onError("Use a JPG, PNG, WebP or AVIF photo.");
      return;
    }
    setPhoto("Adding the photo");
    try {
      const { photo } = await prepare(file);
      const url = await upload(photo, "/returns/photos");
      setPhoto("Photo added");
      return url;
    } catch {
      setPhoto("");
      onError("The photo could not be uploaded. Add it again.");
    }
  }

  return (
    <div className="pb-9">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h2 className="flex-[1_1_300px] text-[26px] leading-[1.15] font-bold tracking-[-0.02em] text-balance wrap-anywhere">
          Why does this go back: {name}?
        </h2>
        {item.left > 1 && (
          <span className="flex items-center gap-2 font-semibold">
            <Stepper
              label={`How many of ${name}`}
              thing={name}
              value={count}
              least={1}
              most={item.left}
              onChange={(count) => onChange({ count })}
            />
            of {item.left}
          </span>
        )}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: these are buttons, not fields */}
      <div
        role="group"
        aria-label={`Reason for ${name}`}
        className="mt-3.5 flex flex-wrap gap-1.5"
      >
        {ids.map((id) => (
          <Chip
            key={id}
            row={`reason-${item.id}`}
            pressed={reason === id}
            onPress={() => onChange({ reason: id })}
          >
            {reasons[id]}
          </Chip>
        ))}
      </div>
      {reason && reason !== "mind" && (
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 flex flex-wrap items-end gap-3 [--color-field:var(--color-fill)]"
        >
          <TextArea
            label="What is wrong with it?"
            rows={2}
            maxLength={NOTE_LENGTH}
            placeholder={
              reason === "broken" ? "One of the cups has a chip" : undefined
            }
            value={note}
            onChange={(event) => onChange({ note: event.target.value })}
            className="flex-[1_1_320px]"
          />
          <label className="relative inline-flex min-h-14 items-center rounded-full bg-ink/8 px-6 font-semibold transition focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-focus hover:bg-ink/14">
            {photo || "Add a photo"}
            <input
              type="file"
              accept={PHOTO_TYPES.join()}
              onChange={({ target }) => {
                const file = target.files?.[0];
                if (file) onPhoto(send(file));
                target.value = "";
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </m.div>
      )}
    </div>
  );
}
