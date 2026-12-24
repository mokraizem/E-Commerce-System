"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import {
  signInCustomer,
  signInVendor,
  signUpCustomer,
  signUpVendor,
} from "@/app/actions";
import bowl from "@/assets/pictures/bowl-chalk.webp";
import lamp from "@/assets/pictures/lamp-petrol.webp";
import rings from "@/assets/pictures/rings.webp";
import speaker from "@/assets/pictures/speaker.webp";
import vase from "@/assets/pictures/vase.webp";
import train from "@/assets/products/train.webp";
import { AccountForm } from "./account-form";
import { Stall } from "./stall";
import { type SideId, TwoSides } from "./two-sides";

function Shelf({ goods }: { goods: [StaticImageData, number][] }) {
  return (
    <div className="flex items-end gap-6">
      {goods.map(([image, height]) => (
        <Image
          key={image.src}
          src={image}
          alt=""
          draggable={false}
          style={{ height }}
          className="w-auto transition-transform duration-300 ease-settle hover:-translate-y-3.5"
        />
      ))}
    </div>
  );
}

const HalfStall = ({ awning }: { awning: "toys" | "sap" }) => (
  <div className="mx-auto -mb-42 w-[min(300px,80%)]">
    <Stall awning={awning} name="Your shop" />
  </div>
);

const link = "inline-flex min-h-11 items-center underline underline-offset-3";

export function SignInPage({ start }: { start: SideId }) {
  return (
    <TwoSides
      start={start}
      sides={{
        customer: {
          title: "I am here to buy",
          text: "Your orders, returns and the shops you follow.",
          form: (typing) => (
            <AccountForm
              action={signInCustomer}
              button="Sign in to buy"
              onInput={typing}
              footer={
                <div className="flex flex-wrap justify-between gap-x-5">
                  <Link href="/join" className={link}>
                    Create an account
                  </Link>
                  <Link href="/forgot-password" className={link}>
                    Forgot your password?
                  </Link>
                </div>
              }
            />
          ),
          picture: (
            <Shelf
              goods={[
                [lamp, 250],
                [bowl, 86],
                [rings, 130],
              ]}
            />
          ),
        },
        vendor: {
          title: "I am here to sell",
          text: "Your shop, its orders and what you have earned.",
          form: (typing) => (
            <AccountForm
              action={signInVendor}
              button="Sign in to my shop"
              onInput={typing}
              footer={
                <div className="flex flex-wrap justify-between gap-x-5">
                  <Link href="/join?as=vendor" className={link}>
                    Create an account
                  </Link>
                  <Link href="/forgot-password?as=vendor" className={link}>
                    Forgot your password?
                  </Link>
                </div>
              }
            />
          ),
          picture: <HalfStall awning="toys" />,
        },
      }}
    />
  );
}

export function JoinPage({ start }: { start: SideId }) {
  return (
    <TwoSides
      start={start}
      sides={{
        customer: {
          title: "I want to buy",
          text: "See every shop, follow the ones you like, and keep track of your parcels.",
          form: (typing) => (
            <AccountForm
              isNew
              action={signUpCustomer}
              button="Create customer account"
              onInput={typing}
              footer={
                <Link href="/sign-in" className={link}>
                  I already have an account
                </Link>
              }
            />
          ),
          picture: (
            <Shelf
              goods={[
                [speaker, 170],
                [vase, 230],
                [train, 120],
              ]}
            />
          ),
        },
        vendor: {
          title: "I want to sell",
          text: "One account, one shop. An admin checks it before it opens.",
          form: (typing) => (
            <AccountForm
              isNew
              action={signUpVendor}
              button="Create vendor account"
              onInput={typing}
              footer={
                <Link href="/sign-in?as=vendor" className={link}>
                  I already have an account
                </Link>
              }
            />
          ),
          picture: <HalfStall awning="sap" />,
        },
      }}
    />
  );
}
