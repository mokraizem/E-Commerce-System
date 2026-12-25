import { MedusaService } from "@medusajs/framework/utils";
import { Arrival } from "./models/arrival";
import { ParcelReturn } from "./models/parcel-return";
import { ShopDesk } from "./models/shop-desk";
import { Talk } from "./models/talk";
import { TalkNote } from "./models/talk-note";

export default class AftercareService extends MedusaService({
  Arrival,
  ParcelReturn,
  ShopDesk,
  Talk,
  TalkNote,
}) {}
