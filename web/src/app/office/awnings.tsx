import { type AwningId, awnings } from "@/lib/stalls";

type Props = { value: AwningId; onPick: (awning: AwningId) => void };

export function AwningPicker({ value, onPick }: Props) {
  return (
    <fieldset>
      <legend className="font-semibold">Awning</legend>
      <div className="-ml-1.5 flex flex-wrap gap-1">
        {awnings.map(({ id, label, dot }) => (
          <label
            key={id}
            title={label}
            className="grid size-12 cursor-pointer place-items-center rounded-full"
          >
            <input
              type="radio"
              name="awning"
              value={id}
              aria-label={label}
              checked={value === id}
              onChange={() => onPick(id)}
              className="peer sr-only"
            />
            <span
              style={{ background: dot }}
              className="size-7.5 rounded-full ring-ink ring-offset-3 ring-offset-[light-dark(#e9ecee,#1f3b41)] transition peer-checked:ring-3 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-8 peer-focus-visible:outline-focus hover:scale-110"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
