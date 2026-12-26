import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import pg from "pg";

const CHANNEL = "talk";
/** Keeps the line open. Servers in between close one that stays silent. */
const BEAT = 25_000;
/** Vercel cuts an answer off after 300 seconds and writes that down as an error. So it ends a little earlier, and the page calls again by itself. */
const LONGEST = 285_000;

/** Who waits for messages: the open pages of each shop and customer. */
const waiting = new Map<string, Set<MedusaResponse>>();
let line: Promise<pg.Client> | undefined;

function hangUp() {
  const old = line;
  line = undefined;
  old?.then((client) => client.end()).catch(() => {});
}

/** One connection for all open pages. Postgres passes the news on, so it doesn't matter which server a message reached. */
function listen() {
  line ??= (async () => {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    client.on("notification", ({ payload }) => {
      for (const res of waiting.get(payload ?? "") ?? []) res.write("data: new\n\n");
    });
    // The pages call again by themselves.
    client.on("error", () => {
      hangUp();
      for (const pages of waiting.values()) for (const res of pages) res.end();
    });
    await client.connect();
    await client.query(`listen ${CHANNEL}`);
    return client;
  })();
  return line;
}

/** Tells the open pages of these shops and customers that there is something new. What it says, they ask for themselves. */
export const announce = (scope: MedusaContainer, ...ids: string[]) =>
  Promise.all(
    ids.map((id) =>
      scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw("select pg_notify(?, ?)", [CHANNEL, id]),
    ),
  );

/** Keeps the answer open and writes a line each time a message comes in for this shop or customer. */
export async function stayInTouch(req: MedusaRequest, res: MedusaResponse, id: string) {
  const pages = waiting.get(id) ?? new Set();
  waiting.set(id, pages.add(res));
  const beat = setInterval(() => res.write(": here\n\n"), BEAT);
  const end = setTimeout(() => res.end(), LONGEST);
  res.on("close", () => {
    clearInterval(beat);
    clearTimeout(end);
    pages.delete(res);
    if (!pages.size && waiting.get(id) === pages) waiting.delete(id);
    // Without anyone waiting, the database can go to sleep.
    if (!waiting.size) hangUp();
  });
  try {
    await listen();
  } catch {
    line = undefined;
    res.sendStatus(503);
    return;
  }
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache, no-transform",
  });
  res.write(": here\n\n");
}
