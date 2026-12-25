import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { COUNTRY, CURRENCY } from "../lib/money";

/** Shekels for a dollar on 25 December 2026. Only this one conversion uses it. */
const RATE = 3.3;

/** A price that looks like one: whole shekels, then steps of 5, and of 10 from ₪300. */
const shekels = (dollars: string) => `(case
  when ${dollars} = 0 then 0
  when ${dollars} * ${RATE} < 20 then greatest(1, round(${dollars} * ${RATE}))
  when ${dollars} * ${RATE} < 300 then round(${dollars} * ${RATE} / 5) * 5
  else round(${dollars} * ${RATE} / 10) * 10
end)`;

/**
 * Runs once. The market started in the United States with dollars, as a placeholder.
 * Prices, delivery costs, shops and places to deliver to move over together, or not at all.
 * Orders keep the money they were paid in.
 */
export default async function moveToPalestine({ container }: ExecArgs) {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  await db.transaction(async (sql) => {
    const { rows: regions } = await sql.raw(
      "select id from region where currency_code = 'usd' and deleted_at is null",
    );
    if (regions.length) {
      const names = { ils: CURRENCY, ps: COUNTRY.code };
      await sql.raw(
        `update price set currency_code = :ils, amount = ${shekels("amount")},
           raw_amount = jsonb_build_object('value', ${shekels("amount")}::text, 'precision', 20),
           updated_at = now()
         where currency_code = 'usd'`,
        names,
      );
      // The site shows what delivery costs from here. Checkout uses the prices above.
      await sql.raw(
        `update seller set currency_code = :ils, updated_at = now(),
           metadata = case when jsonb_typeof(metadata->'delivery') = 'number'
             then jsonb_set(metadata, '{delivery}', to_jsonb(${shekels("(metadata->>'delivery')::numeric")}))
             else metadata end
         where currency_code = 'usd'`,
        names,
      );
      await sql.raw(
        "update geo_zone set country_code = :ps, updated_at = now() where country_code = 'us' and type = 'country'",
        names,
      );
      await sql.raw(
        "update region set currency_code = :ils, updated_at = now() where currency_code = 'usd'",
        names,
      );
      await sql.raw(
        `update region_country set region_id = (select region_id from region_country where iso_2 = 'us')
         where iso_2 = :ps and region_id is null`,
        names,
      );
      await sql.raw(
        "update region_country set region_id = null where iso_2 = 'us'",
      );
    }
    const { rows: known } = await sql.raw(
      "select id from store_currency where currency_code = ? and deleted_at is null",
      [CURRENCY],
    );
    if (known.length) return;
    // Shekels take the place of the dollar, or of the euro that Medusa starts with.
    await sql.raw(
      "update store_currency set currency_code = ?, updated_at = now() where is_default and deleted_at is null",
      [CURRENCY],
    );
  });
  // Redis on the PC would keep the dollar region for another hour, and nobody could check out.
  await container
    .resolve(Modules.CACHING, { allowUnregistered: true })
    ?.clear({ tags: ["*"] });
}
