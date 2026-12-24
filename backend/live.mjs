// Starts the live backend on Vercel. After a new version it first updates the database, once.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { connect, createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";

const { env } = process;
for (const name of ["DATABASE_URL", "JWT_SECRET", "COOKIE_SECRET"]) {
  if (!env[name])
    throw new Error(`Add ${name} to the Vercel project's settings.`);
}
// The lock below needs a direct connection, not one from Neon's pool.
env.DATABASE_URL = env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL;
env.SITE_URL ??= `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
// Until there is an email service, emails fail and are written to the log as errors.
env.SMTP_URL ??= "smtp://localhost:25";
for (const name of ["STORE", "ADMIN", "VENDOR", "AUTH"])
  env[`${name}_CORS`] ??= env.SITE_URL;

// Without its key the photo storage refuses every upload, but the market stays open.
// Vercel can keep names that start with AWS_ for itself, so the key can also come under a name of ours.
if (env.AWS_ENDPOINT_URL_S3) {
  for (const [name, ours] of [
    ["AWS_ACCESS_KEY_ID", "PHOTOS_KEY_ID"],
    ["AWS_SECRET_ACCESS_KEY", "PHOTOS_KEY_SECRET"],
  ]) {
    if (env[ours]) env[name] = env[ours];
    if (!env[name]) {
      console.error(`Photo storage: ${name} is missing. Add ${ours}.`);
      env[name] = "missing";
    }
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

/** The place for uploaded photos. Without it the market still opens, only uploads fail. */
async function makePhotoBucket() {
  if (!env.AWS_ENDPOINT_URL_S3) return;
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
    console.log("Photo storage is ready.");
  } catch (error) {
    if (error.name === "BucketAlreadyOwnedByYou")
      console.log("Photo storage is ready.");
    else console.error(`Photo storage is not ready: ${error.name}`);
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
