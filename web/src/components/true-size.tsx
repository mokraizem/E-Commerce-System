import Image from "next/image";
import type { CSSProperties } from "react";
import type { Product } from "@/lib/market";
import { PRINT_CM } from "@/lib/stalls";

/** The room a product takes at its true size, in centimetres. A photo stands there as a print. */
export const footprint = ({ size }: Product) =>
  size ?? { width: PRINT_CM, height: PRINT_CM };

/** A product at true size. Set how long a centimetre is with `--cm`. */
export function TrueSize({ product }: { product: Product }) {
  const { width, height } = footprint(product);
  return (
    <span
      style={{ "--width": width, "--height": height } as CSSProperties}
      className={`relative block h-[calc(var(--cm)*var(--height))] w-[calc(var(--cm)*var(--width))] ${product.size ? "" : "border-6 border-white shadow-[0_2px_10px_rgb(0_0_0/0.18)]"}`}
    >
      {product.image && (
        <Image
          src={product.image}
          alt=""
          fill
          sizes="480px"
          draggable={false}
          className={product.size ? "object-fill" : "object-cover"}
        />
      )}
    </span>
  );
}
