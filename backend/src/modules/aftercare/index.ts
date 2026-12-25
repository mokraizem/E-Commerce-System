import { Module } from "@medusajs/framework/utils";
import AftercareService from "./service";

/** What happens after a sale: parcels that arrive, things that go back, and messages between customers and shops. */
export const AFTERCARE = "aftercare";

export default Module(AFTERCARE, { service: AftercareService });
