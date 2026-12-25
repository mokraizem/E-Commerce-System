import { MedusaService } from "@medusajs/framework/utils";
import { CashEntry } from "./models/cash-entry";
import { CashPayment } from "./models/cash-payment";

export default class CashService extends MedusaService({
  CashEntry,
  CashPayment,
}) {}
