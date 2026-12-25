import Image from "next/image";
import type { Product } from "@/lib/market";
import { type AwningId, awnings, layOut, STALL } from "@/lib/stalls";

type Props = {
  awning: AwningId;
  /** Written on the sign. */
  name: string;
  /** What the shop sells. The first few stand on the counter. */
  goods?: Product[];
  /** Shows a picture with sample goods instead. */
  stocked?: boolean;
  /** The shutter is down. */
  closed?: boolean;
  priority?: boolean;
};

const across = (units: number) => `${(units / STALL.width) * 100}%`;
const up = (units: number) => `${(units / STALL.height) * 100}%`;

/** A shop's stall as a still picture. It fills the width it is given. */
export function Stall(props: Props) {
  const { awning, name, goods = [], stocked, closed, priority } = props;
  const look = awnings.find((a) => a.id === awning) ?? awnings[0];
  return (
    <span className="@container relative block aspect-[920/1240]">
      <Image
        src={stocked ? look.open : look.empty}
        alt=""
        draggable={false}
        priority={priority}
        sizes="(width >= 768px) 400px, 80vw"
        className="block size-full"
      />
      {layOut(goods).map(({ product, x, width, height }) => (
        <Image
          key={product.id}
          src={product.image}
          alt=""
          width={200}
          height={200}
          draggable={false}
          className={`absolute ${product.size ? "" : "border-[0.9cqw] border-white object-cover"}`}
          style={{
            left: across(STALL.width / 2 + x - width / 2),
            bottom: up(STALL.counter - STALL.bottom),
            width: across(width),
            height: up(height),
          }}
        />
      ))}
      <span className="absolute inset-x-[14.2%] top-[21.6%] h-[40.8%] overflow-hidden">
        <span
          className={`absolute inset-0 bg-[repeating-linear-gradient(to_top,#b4c0c5_0_2.5cqw,#dde4e6_2.5cqw_3cqw,#8d9aa0_3cqw_3.2cqw)] transition-transform duration-500 ease-settle ${closed ? "" : "-translate-y-full"}`}
        />
      </span>
      <span
        className="absolute top-[72.6%] left-1/4 grid h-[8.4%] w-1/2 place-items-center overflow-hidden leading-none font-bold tracking-[-0.02em] whitespace-nowrap text-[#15181a]"
        style={{
          fontSize: `${Math.min(7, 82 / Math.max(1, name.length))}cqw`,
        }}
      >
        {name}
      </span>
    </span>
  );
}
