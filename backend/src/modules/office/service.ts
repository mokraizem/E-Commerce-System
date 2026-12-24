import { MedusaService } from "@medusajs/framework/utils";
import { AdminAction } from "./models/admin-action";
import { Hold } from "./models/hold";

export default class OfficeService extends MedusaService({
  AdminAction,
  Hold,
}) {}
