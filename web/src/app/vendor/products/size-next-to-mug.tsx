import Image from "next/image";
import mug from "@/assets/products/mug.webp";

const MUG_CM = 10;
const ROOM = { width: 200, height: 104 };

type Props = { width?: number; height?: number };

/** Numbers say little, so the product stands next to something everybody knows. */
export function SizeNextToMug({ width, height }: Props) {
  const isKnown = !!width && !!height;
  const [w, h] = isKnown ? [width, height] : [0, 0];
  const pixels = Math.min(
    ROOM.height / Math.max(MUG_CM, h),
    ROOM.width / Math.max(MUG_CM, w),
  );
  return (
    <div className="flex min-h-33 items-end gap-5 overflow-hidden rounded-sheet-inner bg-sky px-5">
      <div className="flex h-29 flex-none items-end gap-3">
        <Image
          src={mug}
          alt="An ordinary mug, 10 cm tall"
          title="An ordinary mug, 10 cm tall"
          style={{ height: MUG_CM * pixels }}
          className="w-auto transition-[height] duration-400 ease-settle"
        />
        <span
          title="Your product"
          style={{ width: w * pixels, height: h * pixels }}
          className="block rounded-t-md bg-(--shop) transition-[width,height] duration-400 ease-settle"
        />
      </div>
      <p className="self-center py-4">
        {isKnown
          ? "Next to an ordinary mug, your product is this big."
          : "Fill in both, and people see how big it is next to a mug."}
      </p>
    </div>
  );
}
