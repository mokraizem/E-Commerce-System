// Starts the live backend on Vercel. After a new version it first updates the database, once.
import { spawn, spawnSync } from "node:child_process";
import pg from "pg";

const { env } = process;
for (const name of ["DATABASE_URL", "JWT_SECRET", "COOKIE_SECRET"]) {
  if (!env[name]) throw new Error(`Add ${name} to the Vercel project's settings.`);
}
// The lock below needs a direct connection, not one from Neon's pool.
env.DATABASE_URL = env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL;
env.SITE_URL ??= `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
// Until there is an email service, emails fail and are written to the log as errors.
env.SMTP_URL ??= "smtp://localhost:25";
for (const name of ["STORE", "ADMIN", "VENDOR", "AUTH"]) env[`${name}_CORS`] ??= env.SITE_URL;

const medusa = "node_modules/@medusajs/cli/cli.js";
const run = (...args) => {
  const { status } = spawnSync("node", [medusa, ...args], { stdio: "inherit" });
  // Only the first word, so a password never reaches the logs.
  if (status !== 0) throw new Error(`medusa ${args[0]} failed.`);
};

const db = new pg.Client({ connectionString: env.DATABASE_URL });
await db.connect();
// Two servers can start at the same moment. The second waits here until the first is done.
await db.query("select pg_advisory_lock(1)");
await db.query("create table if not exists live_version (id text primary key)");
const version = env.VERCEL_DEPLOYMENT_ID ?? "";
const { rowCount: ready } = await db.query("select 1 from live_version where id = $1", [version]);
if (!ready) {
  run("db:migrate", "--execute-safe-links");
  // The first admin comes from the settings. Later changes to the settings do nothing.
  const { rowCount: admins } = await db.query('select 1 from "user" limit 1');
  if (!admins && env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    run("user", "--email", env.ADMIN_EMAIL, "--password", env.ADMIN_PASSWORD);
  }
  if (version) await db.query("insert into live_version values ($1)", [version]);
}
await db.end();

const server = spawn("node", [medusa, "start"], { stdio: "inherit" });
process.on("SIGTERM", () => server.kill("SIGTERM"));
server.on("exit", (code) => process.exit(code ?? 1));
