import type { ComponentProps } from "react";

const looks = {
  solid: "min-h-12 px-6 bg-ink text-paper hover:bg-ink/85",
  quiet: "min-h-11 px-4.5 bg-ink/8 hover:bg-ink/14",
};

type Props = ComponentProps<"button"> & { look?: keyof typeof looks };

export function Button({ look = "solid", className = "", ...props }: Props) {
  return (
    <button
      type="button"
      className={`rounded-full font-semibold whitespace-nowrap transition active:scale-97 disabled:opacity-50 ${looks[look]} ${className}`}
      {...props}
    />
  );
}
