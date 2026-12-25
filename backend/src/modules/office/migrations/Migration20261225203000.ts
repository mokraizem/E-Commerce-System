import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** How often someone tried to sign in, see lib/tries.ts. */
export class Migration20261225203000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "sign_in_try" ("key" text not null primary key, "count" integer not null, "until" timestamptz not null);`,
    );
    this.addSql(
      `create index if not exists "IDX_sign_in_try_until" on "sign_in_try" ("until");`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "sign_in_try";`);
  }
}
