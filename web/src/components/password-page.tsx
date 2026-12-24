import Image from "next/image";
import type { ReactNode } from "react";
import lamp from "@/assets/pictures/lamp-petrol.webp";
import books from "@/assets/products/books.webp";

type Props = { title: string; text: string; children: ReactNode };

/** The yellow page around both steps of a forgotten password. */
export function PasswordPage({ title, text, children }: Props) {
  return (
    <main className="scheme-light flex min-h-svh overflow-hidden bg-sun text-ink">
      <div className="page-width flex w-full flex-wrap items-end gap-x-18 gap-y-8 pt-28">
        <div className="max-w-120 flex-[1_1_440px] self-center pb-16 max-sm:basis-full">
          <h1 className="text-[clamp(40px,5vw,64px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
            {title}
          </h1>
          <p role="status" className="mt-3 mb-6 text-[19px]">
            {text}
          </p>
          {children}
        </div>
        <div className="mx-auto flex flex-[0_1_420px] items-end justify-center gap-5">
          <Image
            src={lamp}
            alt=""
            draggable={false}
            className="h-95 w-auto transition-transform duration-300 ease-settle hover:-translate-y-3.5"
          />
          <Image
            src={books}
            alt=""
            draggable={false}
            className="h-28 w-auto transition-transform duration-300 ease-settle hover:-translate-y-3.5"
          />
        </div>
      </div>
    </main>
  );
}
