import type { StaticImageData } from "next/image";
import books from "@/assets/products/books.webp";
import bowl from "@/assets/products/bowl.webp";
import keyboard from "@/assets/products/keyboard.webp";
import lamp from "@/assets/products/lamp.webp";
import mug from "@/assets/products/mug.webp";
import phones from "@/assets/products/phones.webp";
import snake from "@/assets/products/snake.webp";
import train from "@/assets/products/train.webp";
import { type Look, lookOf } from "./stalls";

// Placeholder shops and products from the approved design, until the backend supplies real ones.

export type Shop = Look & {
  id: string;
  name: string;
  sells: string;
  days?: number;
};

export type Product = {
  id: string;
  name: string;
  price: number;
  /** A picture of our own, or the address of a vendor's photo. */
  image: StaticImageData | string;
  shop: Shop;
};

const audio: Shop = {
  id: "audio",
  ...lookOf("audio"),
  name: "North Audio",
  sells: "Headphones, speakers, earbuds",
  days: 2,
};
const kiln: Shop = {
  id: "kiln",
  ...lookOf("kiln"),
  name: "Kiln & Co",
  sells: "Mugs, bowls and vases",
  days: 4,
};
const desk: Shop = {
  id: "desk",
  ...lookOf("desk"),
  name: "Desk Dept",
  sells: "Lamps, keyboards, chargers",
  days: 2,
};
const sapling: Shop = {
  id: "sapling",
  ...lookOf("sap"),
  name: "Sapling",
  sells: "House plants, potted",
  days: 3,
};
const wheels: Shop = {
  id: "wheels",
  ...lookOf("toys"),
  name: "Little Wheels",
  sells: "Wooden toys",
  days: 2,
};
const paper: Shop = {
  id: "paper",
  ...lookOf("paper"),
  name: "Paper Street",
  sells: "Notebooks and pencils",
  days: 3,
};

export const shops = [audio, kiln, desk, sapling, wheels, paper];

export const products: Product[] = [
  {
    id: "phones",
    name: "Over-ear headphones",
    price: 249,
    image: phones,
    shop: audio,
  },
  { id: "mug", name: "Glazed mug", price: 24, image: mug, shop: kiln },
  { id: "bowl", name: "Serving bowl", price: 46, image: bowl, shop: kiln },
  { id: "lamp", name: "Desk lamp", price: 139, image: lamp, shop: desk },
  {
    id: "keyboard",
    name: "Compact keyboard",
    price: 159,
    image: keyboard,
    shop: desk,
  },
  { id: "snake", name: "Snake plant", price: 42, image: snake, shop: sapling },
  { id: "train", name: "Wooden engine", price: 34, image: train, shop: wheels },
  {
    id: "books",
    name: "Three notebooks",
    price: 21,
    image: books,
    shop: paper,
  },
];
