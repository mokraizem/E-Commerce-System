import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { sameName } from "../lib/shop-name";

/** Runs once. From now on the database refuses a second shop with the same name, whatever its capital letters. */
export default async function oneNamePerShop({ container }: ExecArgs) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const log = container.resolve(ContainerRegistrationKeys.LOGGER);
  const taken = async (name: string) =>
    (
      await db.raw(
        `select 1 from seller where deleted_at is null and ${sameName("name")} = ${sameName("?::text")}`,
        [name],
      )
    ).rows.length > 0;
  // The oldest keeps its name. The others get a number, and their vendors can pick another one.
  const { rows } = await db.raw(
    `select id, name from (
       select id, name, row_number() over (partition by ${sameName("name")} order by created_at, id) as place
       from seller where deleted_at is null
     ) shops where place > 1`,
  );
  for (const { id, name } of rows) {
    let number = 2;
    while (await taken(`${name} ${number}`)) number++;
    await db.raw("update seller set name = ?, updated_at = now() where id = ?", [
      `${name} ${number}`,
      id,
    ]);
    log.info(`Two shops were called ${name}. The newer one is now ${name} ${number}.`);
  }
  await db.raw(
    `create unique index if not exists "IDX_seller_same_name" on seller (${sameName("name")}) where deleted_at is null`,
  );
}
