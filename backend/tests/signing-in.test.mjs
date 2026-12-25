import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, before, test } from "node:test";
import pg from "pg";
import { addAccounts, readAccounts } from "../accounts.mjs";

// Proves that nobody can keep guessing passwords, and that accounts move to another market with their passwords.
const API = process.env.API_URL ?? "http://localhost:9000";
const run = `sign-${Date.now().toString(36)}`;
const password = "test-only-password";
const email = (who) => `${who}-${run}@example.com`;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });

async function call(path, body, headers = {}) {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", ...headers },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const signIn = (actor, who, secret = password, headers) =>
  call(`/auth/${actor}/emailpass`, { email: email(who), password: secret }, headers);
const register = (actor, who, headers) =>
  call(`/auth/${actor}/emailpass/register`, { email: email(who), password }, headers);
const bearer = ({ data }) => ({ authorization: `Bearer ${data.token}` });
const rolesOf = ({ data }) =>
  JSON.parse(Buffer.from(data.token.split(".")[1], "base64url")).app_metadata;

let store;
before(async () => {
  await db.connect();
  store = { "x-publishable-api-key": (await call("/storefront")).data.publishable_key };
});
after(() => db.end());

test("ten wrong passwords close an account for a while, for that visitor only", async () => {
  await register("customer", "guessed");
  const from = (visitor) => ({ "x-visitor": visitor });
  // At the same moment, so none can slip through.
  const tries = await Promise.all(
    Array.from({ length: 14 }, (_, i) => signIn("customer", "guessed", `wrong-${i}`, from("one"))),
  );
  assert.equal(tries.filter((t) => t.status === 401).length, 10);
  const last = await signIn("customer", "guessed", password, from("one"));
  assert.equal(last.status, 429);
  assert.match(last.data.message, /Wait 15 minutes/);
  // Capital letters are the same account, and another door is no way around.
  const loud = { email: email("guessed").toUpperCase(), password };
  assert.equal((await call("/auth/member/emailpass", loud, from("one"))).status, 429);
  assert.equal((await signIn("customer", "guessed", password, from("two"))).status, 200);
  assert.equal((await signIn("customer", "someone-else", "wrong", from("one"))).status, 401);

  await db.query("update sign_in_try set until = now() - interval '1 second'");
  assert.equal((await signIn("customer", "guessed", password, from("one"))).status, 200);
  const { rows } = await db.query("select count(*)::int as n from sign_in_try where until < now()");
  assert.equal(rows[0].n, 0);
});

test("someone who signs in correctly is never stopped", async () => {
  await register("customer", "regular");
  for (let i = 0; i < 15; i++)
    assert.equal((await signIn("customer", "regular")).status, 200);
});

test("emails for a new password and new accounts have a limit too", async () => {
  const ask = () =>
    call("/auth/customer/emailpass/reset-password", { identifier: email("regular") });
  for (let i = 0; i < 5; i++) assert.ok((await ask()).status < 300);
  assert.equal((await ask()).status, 429);
  const many = await Promise.all(
    Array.from({ length: 31 }, (_, i) => register("customer", `many-${i}`, { "x-visitor": run })),
  );
  assert.equal(many.filter((m) => m.status === 429).length, 1);
});

test("accounts move with their passwords, and a shop gets its owner's own email", async () => {
  // Someone who shops and sells, one more customer, and an admin.
  const { data } = await register("customer", "both");
  await call("/store/customers", { email: email("both"), first_name: "Bo" }, { ...store, authorization: `Bearer ${data.token}` });
  const fresh = bearer(await register("member", "seller"));
  const shop = await call("/vendor/sellers", { name: run, email: email("seller"), member_email: email("seller"), currency_code: "ils" }, fresh);
  assert.ok(shop.status < 300, JSON.stringify(shop.data));
  execFileSync("npx", ["medusa", "user", "-e", email("boss"), "-p", password], { stdio: "pipe" });

  const { line } = await readAccounts(db);
  const all = JSON.parse(Buffer.from(line, "base64"));
  const mine = (who) => all.find((a) => a.email === email(who));
  assert.equal(mine("both").customer.first_name, "Bo");
  assert.equal(mine("seller").shop, run);
  assert.ok(mine("boss").admin);
  assert.ok(!Buffer.from(line, "base64").includes(password));

  // As it arrives in a market where the shop signs in with another email, and the others are new.
  const moved = [
    { ...mine("both"), email: email("new-both"), shop: run },
    { ...mine("both"), email: email("new-customer") },
    { ...mine("boss"), email: email("new-boss") },
    { ...mine("seller"), email: email("no-shop"), shop: "A shop nobody has" },
    // An admin here must not become a customer.
    { ...mine("both"), email: email("boss") },
  ];
  const bring = () => addAccounts(db, Buffer.from(JSON.stringify(moved)).toString("base64"));
  const { added, notes } = await bring();
  assert.equal(added, 4);
  assert.equal(notes.length, 2);
  assert.doesNotMatch(notes.join(), /@/);

  const both = await signIn("member", "new-both");
  assert.deepEqual(Object.keys(rolesOf(both)).sort(), ["customer_id", "member_id"]);
  const { seller_members } = (await call("/vendor/sellers", undefined, bearer(both))).data;
  assert.deepEqual(seller_members.map((s) => s.seller.email), [email("new-both")]);
  assert.equal((await signIn("member", "seller")).status, 401);
  const me = await call("/store/customers/me", undefined, { ...store, ...bearer(await signIn("customer", "new-customer")) });
  assert.equal(me.data.customer.first_name, "Bo");
  assert.equal((await call("/admin/users/me", undefined, bearer(await signIn("user", "new-boss")))).data.user.email, email("new-boss"));
  assert.equal((await signIn("member", "no-shop")).status, 200);
  assert.equal(rolesOf(await signIn("user", "boss")).customer_id, undefined);

  // The same line again changes nothing.
  assert.equal((await bring()).added, 4);
  assert.deepEqual(rolesOf(await signIn("member", "new-both")), rolesOf(both));

  // If one goes wrong, none is added.
  moved.unshift({ ...mine("both"), email: email("half") });
  moved.push({ email: null, password: "x" });
  await assert.rejects(bring());
  assert.equal((await signIn("customer", "half")).status, 401);
});
