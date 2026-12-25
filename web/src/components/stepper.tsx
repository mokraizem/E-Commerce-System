type Props = {
  value: number;
  onChange: (value: number) => void;
  /** What it counts, for screen readers. */
  label: string;
  /** What one more or one fewer is of, for screen readers. */
  thing: string;
  least?: number;
  most?: number;
  /** As high as a text field, and as wide as its place. */
  large?: boolean;
};

const step =
  "size-11 flex-none rounded-full text-[21px] font-semibold transition hover:bg-ink/14 active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent";

/** How many there are. Press for one more or fewer, or write the number. */
export function Stepper({
  value,
  onChange,
  label,
  thing,
  least = 0,
  most = 100_000,
  large,
}: Props) {
  return (
    <span
      className={`field items-center justify-between ${large ? "flex p-1.5" : "inline-flex text-body [--color-field:var(--color-fill)]"}`}
    >
      <button
        type="button"
        aria-label={`One fewer ${thing}`}
        disabled={value <= least}
        onClick={() => onChange(value - 1)}
        className={step}
      >
        −
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onFocus={(event) => event.target.select()}
        onChange={({ target }) => {
          const next = Number(target.value.replace(/\D/g, ""));
          onChange(Math.max(least, Math.min(most, next)));
        }}
        style={{ width: `${Math.max(2.5, String(value).length + 1)}ch` }}
        className="h-11 text-center tabular-nums"
      />
      <button
        type="button"
        aria-label={`One more ${thing}`}
        disabled={value >= most}
        onClick={() => onChange(value + 1)}
        className={step}
      >
        +
      </button>
    </span>
  );
}
