import { createHash } from "node:crypto";
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

const MINUTES = 15;

/** How many tries fit in 15 minutes. Many people can share one address, so a visitor gets more than an account. */
const LIMITS = {
  /** Wrong passwords. Signing in correctly doesn't count. */
  signIn: { account: 10, accountAnywhere: 50, visitor: 100 },
  register: { visitor: 30 },
  reset: { accountAnywhere: 5, visitor: 30 },
};
type What = keyof typeof LIMITS;

/** Stops someone who guesses passwords, or who sends many emails or makes many accounts. The counts are in the database, because several servers can run at once. */
export function limitTries(what: What) {
  return async (
    req: MedusaRequest,
    res: MedusaResponse,
    next: MedusaNextFunction,
  ) => {
    const { email, identifier } = (req.body ?? {}) as Record<string, unknown>;
    const account = String(email ?? identifier ?? "")
      .trim()
      .toLowerCase();
    // The site passes this on. On your own computer it's empty, and only the account counts.
    const visitor = req.header("x-visitor") ?? "";
    const about = {
      account: `${account} ${visitor}`,
      accountAnywhere: account,
      visitor,
    };
    const limits = Object.entries(LIMITS[what]) as [
      keyof typeof about,
      number,
    ][];
    // Scrambled, so the table holds no emails or addresses.
    const keys = limits
      .filter(([by]) => about[by].trim())
      .map(([by, max]) => ({
        max,
        key: createHash("sha256")
          .update(`${what} ${by} ${about[by]}`)
          .digest("hex"),
      }));

    const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    let isOver = false;
    // Counted before the password is looked at, so many tries at the same moment can't slip through.
    for (const { key, max } of keys) {
      const { rows } = await db.raw(
        `insert into sign_in_try as t (key, count, until) values (?, 1, now() + interval '${MINUTES} minutes')
         on conflict (key) do update set
           count = case when t.until < now() then 1 else t.count + 1 end,
           until = case when t.until < now() then excluded.until else t.until end
         returning count`,
        [key],
      );
      if (rows[0].count > max) isOver = true;
    }
    if (isOver) {
      res.status(429).json({
        type: "too_many_tries",
        message: `Too many tries. Wait ${MINUTES} minutes, then try again.`,
      });
      return;
    }
    if (what === "signIn") {
      res.on("finish", () => {
        if (res.statusCode >= 300) return;
        const [own, ...shared] = keys.map(({ key }) => key);
        Promise.all([
          db.raw("delete from sign_in_try where key = ? or until < now()", [
            own,
          ]),
          ...shared.map((key) =>
            db.raw(
              "update sign_in_try set count = greatest(count - 1, 0) where key = ?",
              [key],
            ),
          ),
        ]).catch(() => {});
      });
    }
    next();
  };
}
