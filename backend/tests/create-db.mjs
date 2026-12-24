import pg from "pg";

// Creates the database named in DATABASE_URL if it isn't there yet. With "fresh" it starts empty.
const url = new URL(process.env.DATABASE_URL);
const name = url.pathname.slice(1);
url.pathname = "/postgres";

const client = new pg.Client({ connectionString: url.href });
await client.connect();
if (process.argv[2] === "fresh") {
  await client.query(`drop database if exists ${client.escapeIdentifier(name)} with (force)`);
}
const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
if (rowCount === 0) await client.query(`create database ${client.escapeIdentifier(name)}`);
await client.end();
