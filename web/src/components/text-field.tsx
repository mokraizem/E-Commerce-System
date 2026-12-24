import { type ComponentProps, useId } from "react";

type Props = ComponentProps<"input"> & { label: string };

export function TextField({ label, className = "", ...props }: Props) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <input
        id={id}
        className="min-h-13 w-full rounded-card-inner border border-field-border bg-raised px-4 text-ink hover:border-ink"
        {...props}
      />
    </div>
  );
}
