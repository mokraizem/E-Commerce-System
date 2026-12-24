import { Module } from "@medusajs/framework/utils";
import OfficeService from "./service";

export const OFFICE = "office";

export default Module(OFFICE, { service: OfficeService });
