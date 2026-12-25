import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";

/** What counts as the same name: capital letters and extra spaces make no difference. The database has a unique index on it. */
export const sameName = (name: string) =>
  `lower(regexp_replace(btrim(${name}), '\\s+', ' ', 'g'))`;

/** Refuses a name that another shop has, in words the vendor understands. */
export async function uniqueShopName(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const name = (req.body as { name?: unknown } | undefined)?.name;
  if (typeof name !== "string") return next();
  const last = req.originalUrl.split("?")[0].split("/")[3] ?? "";
  const own = last === "me" ? (req.header("x-seller-id") ?? "") : last;
  const { rows } = await req.scope
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)
    .raw(
      `select 1 from seller where deleted_at is null and id <> ? and ${sameName("name")} = ${sameName("?::text")}`,
      [own, name],
    );
  next(
    rows.length
      ? new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          "A shop with this name already exists.",
        )
      : undefined,
  );
}
