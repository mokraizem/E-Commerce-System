import { TextField } from "@/components/text-field";
import { type Delivery, toNumber } from "@/lib/goods";
import { SIGN } from "@/lib/market";

export type DeliveryTexts = Record<keyof Delivery, string>;

export const toTexts = (delivery: Delivery | null): DeliveryTexts => ({
  fee: String(delivery?.fee ?? ""),
  packs: String(delivery?.packs ?? ""),
  arrives: String(delivery?.arrives ?? ""),
});

/** What isn't a number becomes NaN, which the server refuses with the right words. */
export const toDelivery = ({
  fee,
  packs,
  arrives,
}: DeliveryTexts): Delivery => ({
  fee: toNumber(fee) ?? Number.NaN,
  packs: toNumber(packs) ?? Number.NaN,
  arrives: toNumber(arrives) ?? Number.NaN,
});

const labels = [
  ["fee", `Costs, in ${SIGN}`],
  ["packs", "Days to pack"],
  ["arrives", "Days to arrive"],
] as const;

type Props = {
  value: DeliveryTexts;
  onChange: (value: DeliveryTexts) => void;
};

export function DeliveryFields({ value, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-3.5">
      {labels.map(([key, label]) => (
        <TextField
          key={key}
          label={label}
          inputMode={key === "fee" ? "decimal" : "numeric"}
          autoComplete="off"
          value={value[key]}
          onChange={(event) =>
            onChange({ ...value, [key]: event.target.value })
          }
          className="flex-[1_1_130px]"
        />
      ))}
    </div>
  );
}
