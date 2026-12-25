import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225122201 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "talk" drop constraint if exists "talk_seller_id_customer_id_unique";`);
    this.addSql(`alter table if exists "shop_desk" drop constraint if exists "shop_desk_seller_id_unique";`);
    this.addSql(`alter table if exists "parcel_return" drop constraint if exists "parcel_return_number_unique";`);
    this.addSql(`alter table if exists "arrival" drop constraint if exists "arrival_order_id_unique";`);
    this.addSql(`create table if not exists "arrival" ("id" text not null, "order_id" text not null, "days" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "arrival_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_arrival_deleted_at" ON "arrival" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_arrival_order_id_unique" ON "arrival" ("order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "parcel_return" ("id" text not null, "number" text not null, "order_id" text not null, "seller_id" text not null, "customer_id" text not null, "state" text check ("state" in ('packed', 'sent', 'here', 'asked', 'done', 'refused')) not null, "items" jsonb not null, "goods" numeric not null, "post" numeric not null, "sent_at" timestamptz null, "here_at" timestamptz null, "closed_at" timestamptz null, "claim" text null, "claimed_by" text check ("claimed_by" in ('shop', 'customer')) null, "question" text null, "verdict" text null, "raw_goods" jsonb not null, "raw_post" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "parcel_return_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_parcel_return_deleted_at" ON "parcel_return" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_parcel_return_number_unique" ON "parcel_return" ("number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_parcel_return_order_id" ON "parcel_return" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_parcel_return_seller_id" ON "parcel_return" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_parcel_return_state" ON "parcel_return" ("state") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "shop_desk" ("id" text not null, "seller_id" text not null, "address" text not null default '', "answers" text[] not null default '{}', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "shop_desk_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_desk_deleted_at" ON "shop_desk" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_shop_desk_seller_id_unique" ON "shop_desk" ("seller_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "talk" ("id" text not null, "seller_id" text not null, "customer_id" text not null, "last_at" timestamptz not null, "last_from" text check ("last_from" in ('customer', 'shop')) not null, "last_text" text not null, "customer_saw" timestamptz null, "shop_saw" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "talk_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_talk_deleted_at" ON "talk" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_talk_seller_id_customer_id_unique" ON "talk" ("seller_id", "customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_talk_customer_id" ON "talk" ("customer_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "talk_note" ("id" text not null, "talk_id" text not null, "from" text check ("from" in ('customer', 'shop')) not null, "text" text not null, "thing" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "talk_note_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_talk_note_deleted_at" ON "talk_note" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_talk_note_talk_id_created_at" ON "talk_note" ("talk_id", "created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "arrival" cascade;`);

    this.addSql(`drop table if exists "parcel_return" cascade;`);

    this.addSql(`drop table if exists "shop_desk" cascade;`);

    this.addSql(`drop table if exists "talk" cascade;`);

    this.addSql(`drop table if exists "talk_note" cascade;`);
  }

}
