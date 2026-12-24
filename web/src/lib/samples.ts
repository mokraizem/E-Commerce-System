import type { StaticImageData } from "next/image";
import books from "@/assets/products/books.webp";
import bowl from "@/assets/products/bowl.webp";
import keyboard from "@/assets/products/keyboard.webp";
import lamp from "@/assets/products/lamp.webp";
import mug from "@/assets/products/mug.webp";
import phones from "@/assets/products/phones.webp";
import snake from "@/assets/products/snake.webp";
import train from "@/assets/products/train.webp";

// Placeholder shops and products from the approved design, until the backend supplies real ones.

export type Shop = {
  id: string;
  name: string;
  sells: string;
  /** The shop's own colour, and text that is readable on it. */
  color: string;
  onColor: string;
  /** A pale version, used behind the shop's products. */
  tint: string;
  dot: string;
  days: number;
};

export type Product = {
  id: string;
  name: string;
  price: number;
  image: StaticImageData;
  shop: Shop;
};

const audio: Shop = {
  id: "audio",
  name: "North Audio",
  sells: "Headphones, speakers, earbuds",
  color: "#0a454b",
  onColor: "#ffffff",
  tint: "#d8e8e9",
  dot: "#1c7078",
  days: 2,
};
const kiln: Shop = {
  id: "kiln",
  name: "Kiln & Co",
  sells: "Mugs, bowls and vases",
  color: "#1f46a3",
  onColor: "#ffffff",
  tint: "#dbe4f8",
  dot: "#3568d8",
  days: 4,
};
const desk: Shop = {
  id: "desk",
  name: "Desk Dept",
  sells: "Lamps, keyboards, chargers",
  color: "#ffce1f",
  onColor: "#16140a",
  tint: "#fff0b5",
  dot: "#f0aa12",
  days: 2,
};
const sapling: Shop = {
  id: "sapling",
  name: "Sapling",
  sells: "House plants, potted",
  color: "#1f5a32",
  onColor: "#ffffff",
  tint: "#dbecdf",
  dot: "#3f9150",
  days: 3,
};
const wheels: Shop = {
  id: "wheels",
  name: "Little Wheels",
  sells: "Wooden toys",
  color: "#c23321",
  onColor: "#ffffff",
  tint: "#fbdfda",
  dot: "#e0432f",
  days: 2,
};
const paper: Shop = {
  id: "paper",
  name: "Paper Street",
  sells: "Notebooks and pencils",
  color: "#f79fc3",
  onColor: "#2b0d19",
  tint: "#fde1ec",
  dot: "#ee79a8",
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
