import { Module } from "@medusajs/framework/utils";
import CashService from "./service";

/** Orders paid at the door, and the commission that shops owe the market for them. */
export const CASH = "cash";

export default Module(CASH, { service: CashService });
