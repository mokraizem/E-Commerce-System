// Starts the live backend on Vercel. After a new version it first updates the database, once.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { connect, createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { createTransport } from "nodemailer";
import pg from "pg";
import { addAccounts } from "./accounts.mjs";

const { env } = process;
for (const name of ["DATABASE_URL", "JWT_SECRET", "COOKIE_SECRET"]) {
  if (!env[name])
    throw new Error(`Add ${name} to the Vercel project's settings.`);
}
// The lock below needs a direct connection, not one from Neon's pool.
env.DATABASE_URL = env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL;
env.SITE_URL ??= `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
// Emails go out through the market's own Gmail account. Google shows its app password with spaces in it.
const mailAddress = (env.MAIL_ADDRESS ?? "").trim();
const mailPassword = (env.MAIL_PASSWORD ?? "").replace(/\s/g, "");
if (mailAddress && mailPassword) {
  env.SMTP_URL ??= `smtps://${encodeURIComponent(mailAddress)}:${encodeURIComponent(mailPassword)}@smtp.gmail.com:465`;
  env.MAIL_FROM ??= `Market <${mailAddress}>`;
}
const hasMail = Boolean(env.SMTP_URL);
// Without an email service emails fail and are written to the log as errors.
env.SMTP_URL ??= "smtp://localhost:25";
// The sample accounts use these. Nobody here can read their mail, and some belong to strangers.
env.MAIL_SKIP ??=
  "example.com,example.org,example.net,vendor.com,customer.com,admin.com,test.com";
for (const name of ["STORE", "ADMIN", "VENDOR", "AUTH"])
  env[`${name}_CORS`] ??= env.SITE_URL;

// Without its key the photo storage refuses every upload, but the market stays open.
// Vercel can keep names that start with AWS_ for itself, so the key can also come under a name of ours.
if (env.AWS_ENDPOINT_URL_S3) {
  for (const [name, ours] of [
    ["AWS_ACCESS_KEY_ID", "PHOTOS_KEY_ID"],
    ["AWS_SECRET_ACCESS_KEY", "PHOTOS_KEY_SECRET"],
  ]) {
    const key = (env[ours] ?? env[name] ?? "").trim();
    if (!key) console.error(`Photo storage: ${name} is missing. Add ${ours}.`);
    else if (!/^[\w-]+$/.test(key))
      console.error(
        `Photo storage: ${env[ours] ? ours : name} is not a whole key. It has a space, a dot or another sign that keys don't have. Copy it again.`,
      );
    env[name] = key || "missing";
  }
}

// Vercel stops a server that takes no connections within 30 seconds, and a new version can need longer.
// So this port opens at once, and visitors wait here until Medusa answers on its own port.
const medusaPort = 9000;
let opened;
const open = new Promise((resolve) => (opened = resolve));
createServer(async (visitor) => {
  visitor.on("error", () => visitor.destroy());
  await open;
  const inner = connect(medusaPort, "127.0.0.1");
  inner.on("error", () => visitor.destroy());
  visitor.on("close", () => inner.destroy());
  visitor.pipe(inner).pipe(visitor);
}).listen(env.PORT);

const medusa = "node_modules/@medusajs/cli/cli.js";
const run = async (...args) => {
  const [status] = await once(
    spawn("node", [medusa, ...args], { stdio: "inherit" }),
    "exit",
  );
  // Only the first word, so a password never reaches the logs.
  if (status !== 0) throw new Error(`medusa ${args[0]} failed.`);
};

/** The place for uploaded photos. Without it the market still opens, only uploads fail. Answers whether it's there. */
async function makePhotoBucket() {
  if (!env.AWS_ENDPOINT_URL_S3) return false;
  try {
    const storage = new S3Client({
      endpoint: env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    });
    await storage.send(new CreateBucketCommand({ Bucket: "photos" }));
  } catch (error) {
    if (error.name !== "BucketAlreadyOwnedByYou") {
      console.error(`Photo storage is not ready: ${error.name}`);
      return false;
    }
  }
  console.log("Photo storage is ready.");
  return true;
}

/** Brings the sample shops and the customer online, once. If the server stops halfway, the next start goes on where it was. */
async function addSampleData() {
  if (!env.SAMPLE_PASSWORD) return;
  const db = new pg.Client({ connectionString: env.DATABASE_URL });
  // A lost connection must not stop the market.
  db.on("error", (error) => console.error(`Sample data: ${error.message}`));
  try {
    await db.connect();
    const isDone = async () =>
      (await db.query("select 1 from live_version where id = 'sample-data'"))
        .rowCount > 0;
    if (await isDone()) return;
    // One server at a time. Another one that is busy with it holds this lock.
    const { rows } = await db.query("select pg_try_advisory_lock(2) as mine");
    if (!rows[0].mine || (await isDone())) return;
    if (!(await makePhotoBucket())) {
      console.error("Sample data: waiting for the photo storage.");
      return;
    }
    await run("exec", "./src/scripts/add-sample-shops.js", "live");
    await db.query("insert into live_version values ('sample-data')");
    console.log("Sample data is online.");
  } catch (error) {
    console.error(`Sample data is not complete: ${error.message}`);
  } finally {
    await db.end().catch(() => {});
  }
}

/** Brings the accounts from ACCOUNTS online, once for each new line. See accounts.mjs. */
async function addOwnAccounts() {
  const line = (env.ACCOUNTS ?? "").trim();
  if (!line) return;
  const mark = `accounts-${createHash("sha256").update(line).digest("hex")}`;
  const db = new pg.Client({ connectionString: env.DATABASE_URL });
  db.on("error", (error) => console.error(`Accounts: ${error.message}`));
  try {
    await db.connect();
    await db.query("select pg_advisory_lock(3)");
    const { rowCount: done } = await db.query(
      "select 1 from live_version where id = $1",
      [mark],
    );
    if (done) return;
    const { added, notes } = await addAccounts(db, line);
    await db.query("insert into live_version values ($1)", [mark]);
    for (const note of notes) console.log(`Accounts: ${note}`);
    console.log(`Accounts: ${added} are online. ACCOUNTS can be deleted from the settings.`);
  } catch (error) {
    // Only the kind of error, because the rest can hold an email.
    console.error(`Accounts were not added: ${error.code ?? error.name}`);
  } finally {
    await db.end().catch(() => {});
  }
}

/** Says in the log whether the email service lets us in. Never the address or the password. */
async function checkMail() {
  if (!hasMail) return console.log("Emails: off. Add MAIL_ADDRESS and MAIL_PASSWORD.");
  try {
    await createTransport({ url: env.SMTP_URL, connectionTimeout: 8000 }).verify();
    console.log("Emails: ready.");
  } catch (error) {
    console.error(
      error.code === "EAUTH"
        ? "Emails: the address or the app password is wrong. Make a new app password and copy it again."
        : `Emails: the service can't be reached (${error.code}).`,
    );
  }
}

const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();
// Two servers can start at the same moment. The second waits here until the first is done.
await db.query("select pg_advisory_lock(1)");
await db.query("create table if not exists live_version (id text primary key)");
const version = env.VERCEL_DEPLOYMENT_ID ?? "";
const { rowCount: ready } = await db.query(
  "select 1 from live_version where id = $1",
  [version],
);
if (!ready) {
  await run("db:migrate", "--execute-safe-links");
  // The first admin comes from the settings. Later changes to the settings do nothing.
  const { rowCount: admins } = await db.query('select 1 from "user" limit 1');
  if (!admins && env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    await run(
      "user",
      "--email",
      env.ADMIN_EMAIL,
      "--password",
      env.ADMIN_PASSWORD,
    );
  }
  await makePhotoBucket();
  if (version)
    await db.query("insert into live_version values ($1)", [version]);
}
await db.end();

const server = spawn("node", [medusa, "start"], {
  stdio: "inherit",
  env: { ...env, PORT: medusaPort },
});
process.on("SIGTERM", () => server.kill("SIGTERM"));
server.on("exit", (code) => process.exit(code ?? 1));

const answers = () =>
  fetch(`http://127.0.0.1:${medusaPort}/health`).then(
    (response) => response.ok,
    () => false,
  );
while (!(await answers())) await wait(100);
opened();
// Visitors don't wait for this.
// Once for each version. Many servers can start at once, and Google closes an account that gets many wrong sign-ins.
if (!ready) await checkMail();
await addSampleData();
// The shops have to be there first.
await addOwnAccounts();
