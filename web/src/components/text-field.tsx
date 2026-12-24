import { type ComponentProps, type ReactNode, useId } from "react";

/** A solid plate like the shop signs, with its label inside. */
const plate =
  "relative block cursor-text rounded-sheet-inner bg-field px-5 pt-2.5 pb-2 text-ink transition-shadow hover:shadow-[inset_0_0_0_2px_var(--color-ink)] has-[:is(input,textarea):focus]:shadow-[inset_0_0_0_3px_var(--color-ink)] contrast-more:shadow-[inset_0_0_0_2px_var(--color-ink)]";
const text =
  "block w-full bg-transparent text-[19px] font-semibold outline-none placeholder:font-normal placeholder:text-muted";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  /** A small control on the right, such as "Show". */
  extra?: ReactNode;
};

export function TextField({
  label,
  extra,
  className = "",
  ...props
}: FieldProps) {
  return (
    <div className={`relative ${className}`}>
      <label className={plate}>
        <span className="block text-small font-semibold">{label}</span>
        <input className={`${text} h-8 ${extra ? "pr-20" : ""}`} {...props} />
      </label>
      {extra}
    </div>
  );
}

type AreaProps = ComponentProps<"textarea"> & { label: string };

export function TextArea({ label, className = "", ...props }: AreaProps) {
  const id = useId();
  return (
    <label className={`${plate} ${className}`}>
      <span id={id} className="block text-small font-semibold">
        {label}
      </span>
      {/* Named by the span alone, or its own text would become part of its name. */}
      <textarea
        aria-labelledby={id}
        className={`${text} resize-y py-1`}
        {...props}
      />
    </label>
  );
}
