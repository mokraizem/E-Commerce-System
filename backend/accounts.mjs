// Takes everyone's accounts from one database to another, with their emails and passwords.
// `dev accounts` runs this file on your own computer and copies one long line. In Vercel's settings that line is called ACCOUNTS, and live.mjs reads it there.
// Passwords are never readable in it, only the scrambled form the database keeps. Treat the line like a password all the same.
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import pg from "pg";

/** Every account, as one line. */
export async function readAccounts(db) {
  const { rows } = await db.query(`
    select p.entity_id as email, p.provider_metadata->>'password' as password,
      case when c.id is not null then json_build_object('first_name', c.first_name, 'last_name', c.last_name, 'phone', c.phone) end as customer,
      case when u.id is not null then json_build_object('first_name', u.first_name, 'last_name', u.last_name) end as admin,
      s.name as shop
    from provider_identity p
    join auth_identity a on a.id = p.auth_identity_id and a.deleted_at is null
    left join customer c on c.id = a.app_metadata->>'customer_id' and c.deleted_at is null
    left join "user" u on u.id = a.app_metadata->>'user_id' and u.deleted_at is null
    left join seller_member m on m.member_id = a.app_metadata->>'member_id' and m.is_owner and m.deleted_at is null
    left join seller s on s.id = m.seller_id and s.deleted_at is null
    where p.provider = 'emailpass' and p.deleted_at is null
      and p.provider_metadata->>'password' is not null
      and (u.id is not null or a.app_metadata->>'user_id' is null)
    order by p.created_at`);
  return {
    count: rows.length,
    line: Buffer.from(JSON.stringify(rows)).toString("base64"),
  };
}

/** Puts all accounts in, or none if something goes wrong. Shops are found by their name. Says what it left out, without emails. */
export async function addAccounts(db, line) {
  const accounts = JSON.parse(Buffer.from(line, "base64").toString());
  const notes = [];
  let added = 0;
  await db.query("begin");
  try {
    for (const account of accounts) {
      const note = await addAccount(db, account);
      if (note) notes.push(note);
      if (note !== MIXED) added++;
    }
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
  return { added, notes };
}

const MIXED =
  "One account was left out: its email belongs to an admin on one side, and to a customer or vendor on the other.";

async function addAccount(db, { email, password, customer, admin, shop }) {
  const one = async (sql, ...values) => (await db.query(sql, values)).rows[0];
  const id = (prefix) => `${prefix}_${randomUUID().replaceAll("-", "")}`;

  let login = await one(
    `select a.id, a.app_metadata as roles from provider_identity p join auth_identity a on a.id = p.auth_identity_id
     where p.provider = 'emailpass' and p.entity_id = $1`,
    email,
  );
  // An admin never shops or sells, so the two are not joined.
  const roles = Object.keys(login?.roles ?? {}).filter((r) => r.endsWith("_id"));
  if (admin ? roles.some((role) => role !== "user_id") : roles.includes("user_id"))
    return MIXED;
  if (login) {
    await db.query(
      `update provider_identity set updated_at = now(), provider_metadata = coalesce(provider_metadata, '{}') || jsonb_build_object('password', $2::text)
       where provider = 'emailpass' and entity_id = $1`,
      [email, password],
    );
  } else {
    login = { id: id("authid"), roles: null };
    await db.query("insert into auth_identity (id) values ($1)", [login.id]);
    await db.query(
      `insert into provider_identity (id, entity_id, provider, auth_identity_id, provider_metadata)
       values ($1, $2, 'emailpass', $3, jsonb_build_object('password', $4::text))`,
      [id("provid"), email, login.id, password],
    );
  }
  const giveRole = (role, to) =>
    db.query(
      "update auth_identity set updated_at = now(), app_metadata = coalesce(app_metadata, '{}') || jsonb_build_object($2::text, $3::text) where id = $1",
      [login.id, role, to],
    );

  if (admin) {
    const there = await one(
      'select id from "user" where email = $1 and deleted_at is null',
      email,
    );
    const userId = there?.id ?? id("user");
    if (!there)
      await db.query(
        'insert into "user" (id, email, first_name, last_name) values ($1, $2, $3, $4)',
        [userId, email, admin.first_name, admin.last_name],
      );
    await giveRole("user_id", userId);
  }

  if (customer) {
    const there = await one(
      "select id from customer where email = $1 and has_account and deleted_at is null",
      email,
    );
    const customerId = there?.id ?? id("cus");
    if (!there)
      await db.query(
        "insert into customer (id, email, has_account, first_name, last_name, phone) values ($1, $2, true, $3, $4, $5)",
        [customerId, email, customer.first_name, customer.last_name, customer.phone],
      );
    await giveRole("customer_id", customerId);
  }

  if (!shop) return;
  const owner = await one(
    `select s.id as shop, m.id, m.email from seller s
     join seller_member sm on sm.seller_id = s.id and sm.is_owner and sm.deleted_at is null
     join member m on m.id = sm.member_id and m.deleted_at is null
     where s.name = $1 and s.deleted_at is null`,
    shop,
  );
  if (!owner) return `The shop ${shop} isn't here, so its vendor can sign in but has no shop yet.`;
  if (login.roles?.member_id === owner.id) return;
  const taken = await one(
    `select 1 from member where email = $1 and id <> $2 and deleted_at is null
     union all select 1 from seller where email = $1 and id <> $3 and deleted_at is null`,
    email,
    owner.id,
    owner.shop,
  );
  if (taken || login.roles?.member_id)
    return `The shop ${shop} kept its old sign-in, because that email already has another shop here.`;

  // The shop leaves the login it had here. A login that opens nothing any more goes away.
  await db.query(
    "update auth_identity set updated_at = now(), app_metadata = app_metadata - 'member_id' where app_metadata->>'member_id' = $1",
    [owner.id],
  );
  await db.query(
    `delete from auth_identity where id in (select auth_identity_id from provider_identity where provider = 'emailpass' and entity_id = $1)
     and id <> $2 and coalesce(app_metadata, '{}') - 'role' = '{}'`,
    [owner.email, login.id],
  );
  await db.query("update member set email = $2, updated_at = now() where id = $1", [owner.id, email]);
  await db.query("update seller set email = $2, updated_at = now() where id = $1", [owner.shop, email]);
  await giveRole("member_id", owner.id);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const { count, line } = await readAccounts(db);
  await db.end();
  console.error(`${count} accounts.`);
  // Vercel takes 64 KB for all settings together.
  if (line.length > 50_000) {
    console.error("That is too much for Vercel's settings.");
    process.exit(1);
  }
  console.log(line);
}
