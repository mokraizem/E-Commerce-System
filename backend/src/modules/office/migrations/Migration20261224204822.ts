import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261224204822 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "office_hold" drop constraint if exists "office_hold_subject_id_unique";`);
    this.addSql(`create table if not exists "admin_action" ("id" text not null, "admin" text not null, "action" text not null, "subject_id" text null, "subject" text not null, "detail" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "admin_action_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_admin_action_deleted_at" ON "admin_action" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_admin_action_subject_id" ON "admin_action" ("subject_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_admin_action_created_at" ON "admin_action" ("created_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "office_hold" ("id" text not null, "kind" text check ("kind" in ('customer', 'product')) not null, "subject_id" text not null, "reason" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "office_hold_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_office_hold_deleted_at" ON "office_hold" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_office_hold_subject_id_unique" ON "office_hold" ("subject_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "admin_action" cascade;`);

    this.addSql(`drop table if exists "office_hold" cascade;`);
  }

}
