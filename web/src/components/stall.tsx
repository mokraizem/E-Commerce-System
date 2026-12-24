import Image from "next/image";
import { type AwningId, awnings } from "@/lib/stalls";

type Props = {
  awning: AwningId;
  /** Written on the sign. */
  name: string;
  /** With sample goods on the counter. */
  stocked?: boolean;
  priority?: boolean;
};

/** A shop's stall. It fills the width it is given. */
export function Stall({ awning, name, stocked, priority }: Props) {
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
