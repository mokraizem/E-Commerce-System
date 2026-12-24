import { Button } from "@/components/button";

type Props = {
  value: number;
  onChange: (value: number) => void;
  /** What it counts, for screen readers. */
  label: string;
  /** For what is on the left and right of the number. */
  thing: string;
};

const MOST = 100_000;
const step = "min-h-11! w-11 px-0! text-[19px]";

/** How many there are. Press for one more or fewer, or write the number. */
export function Stepper({ value, onChange, label, thing }: Props) {
  return (
    <span className="flex items-center gap-0.5">
      <Button
        look="quiet"
        aria-label={`One fewer ${thing}`}
        disabled={!value}
        onClick={() => onChange(value - 1)}
        className={step}
      >
        −
      </Button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value}
        onFocus={(event) => event.target.select()}
        onChange={({ target }) =>
          onChange(Math.min(MOST, Number(target.value.replace(/\D/g, ""))))
        }
        style={{ width: `${Math.max(3, String(value).length + 1.5)}ch` }}
        className="h-11 rounded-[14px] bg-transparent text-center font-semibold tabular-nums outline-none hover:shadow-[inset_0_0_0_2px_var(--color-ink)] focus:shadow-[inset_0_0_0_3px_var(--color-ink)]"
      />
      <Button
        look="quiet"
        aria-label={`One more ${thing}`}
        disabled={value >= MOST}
        onClick={() => onChange(value + 1)}
        className={step}
      >
        +
      </Button>
    </span>
  );
}
