import { type ComponentProps, type ReactNode, useId } from "react";

const title = "mb-1.5 block font-semibold";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  /** A small control on the right, such as "Show". */
  extra?: ReactNode;
};

/** One line to fill in: a capsule like the search and the buttons, with its label above. */
export function TextField({
  label,
  extra,
  className = "",
  ...props
}: FieldProps) {
  return (
    <div className={`relative ${className}`}>
      <label className="block">
        <span className={title}>{label}</span>
        <span className="field block">
          <input
            className={`h-14 w-full pl-6 ${extra ? "pr-24" : "pr-6"}`}
            {...props}
          />
        </span>
      </label>
      {extra && <span className="absolute right-1.5 bottom-1.5">{extra}</span>}
    </div>
  );
}

type AreaProps = ComponentProps<"textarea"> & { label: string };

/** Grows with what is written in it. */
export function TextArea({
  label,
  className = "",
  rows = 3,
  ...props
}: AreaProps) {
  const id = useId();
  return (
    <label className={`block ${className}`}>
      <span id={id} className={title}>
        {label}
      </span>
      <span className="field block py-3.5">
        {/* Named by the span alone, or its own text would become part of its name. */}
        <textarea
          aria-labelledby={id}
          rows={rows}
          style={{ minHeight: `${rows * 1.4}em` }}
          className="block max-h-[60vh] w-full px-6 leading-[1.4] [field-sizing:content] supports-[field-sizing:content]:resize-none"
          {...props}
        />
      </span>
    </label>
  );
}
