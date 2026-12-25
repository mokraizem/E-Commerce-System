import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225151733 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cash_entry" drop constraint if exists "cash_entry_order_id_unique";`);
    this.addSql(`create table if not exists "cash_entry" ("id" text not null, "seller_id" text not null, "order_id" text not null, "number" integer not null, "who" text not null, "kind" text check ("kind" in ('sale', 'back')) not null, "cash" numeric not null, "goods" numeric not null, "amount" numeric not null, "note" text not null default '', "payment_id" text null, "raw_cash" jsonb not null, "raw_goods" jsonb not null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cash_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_entry_deleted_at" ON "cash_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cash_entry_order_id_unique" ON "cash_entry" ("order_id") WHERE kind = 'sale' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_entry_seller_id" ON "cash_entry" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_entry_payment_id" ON "cash_entry" ("payment_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "cash_payment" ("id" text not null, "seller_id" text not null, "amount" numeric not null, "arrived_at" timestamptz null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cash_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_deleted_at" ON "cash_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cash_payment_seller_id" ON "cash_payment" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cash_payment_one_waits" ON "cash_payment" ("seller_id") WHERE arrived_at IS NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cash_entry" cascade;`);

    this.addSql(`drop table if exists "cash_payment" cascade;`);
  }

}
