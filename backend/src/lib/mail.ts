import path from "node:path";
import { createTransport } from "nodemailer";

type Letter = {
  to: string;
  subject: string;
  text: string;
  button: { label: string; url: string; color?: string };
  /** Why they get it, or what to do if they didn't expect it. */
  footer: string;
  /** A file in backend/emails, on a coloured band. */
  picture: { file: string; background: string };
};

export const siteUrl = process.env.SITE_URL!;

const SECOND = 1000;
const transport = createTransport({
  url: process.env.SMTP_URL!,
  connectionTimeout: 8 * SECOND,
  greetingTimeout: 8 * SECOND,
  socketTimeout: 10 * SECOND,
});

/** Addresses that nobody here owns, such as the sample shops'. Whoever does own one could ask for a new password. */
const notReal = new Set((process.env.MAIL_SKIP ?? "").split(",").filter(Boolean));

/** Work that ends in an email and isn't done yet. */
const busy = new Set<Promise<unknown>>();
function keep<T>(work: Promise<T>) {
  const done = work.catch(() => {}).finally(() => busy.delete(done));
  busy.add(done);
  return work;
}

/** Vercel pauses the server as soon as it has answered, and an email that is on its way then stays behind. So an answer waits for the emails it caused, but not for longer than 12 seconds. */
export async function mailSent() {
  const late = Date.now() + 12 * SECOND;
  while (busy.size && Date.now() < late)
    await Promise.race([
      Promise.all(busy),
      new Promise((done) => setTimeout(done, late - Date.now())),
    ]);
}

/** Wraps what listens for an event and then sends an email. */
export const mailer =
  <T>(send: (args: T) => Promise<void>) =>
  (args: T) =>
    keep(send(args));

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

/** One layout for every email: a picture, a heading, a paragraph and one button. */
export const sendMail = (letter: Letter) => keep(send(letter));

async function send(letter: Letter) {
  if (notReal.has(letter.to.split("@").pop()!.toLowerCase())) return;
  const { to, subject, text, button, footer, picture } = letter;
  const font = "font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif";
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject,
    text: `${text}\n\n${button.label}: ${button.url}\n\n${footer}`,
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#e9ecee">
<table role="presentation" align="center" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border-radius:28px;overflow:hidden">
<tr><td align="center" valign="bottom" style="padding:24px 24px 0;background:${picture.background};line-height:0"><img src="cid:picture" alt="" width="200" style="display:block"></td></tr>
<tr><td style="padding:28px;${font};font-size:17px;line-height:1.47;color:#15181a">
<h1 style="margin:0;font-size:28px;line-height:1.1;letter-spacing:-0.02em">${escape(subject)}</h1>
<p style="margin:16px 0 24px">${escape(text).replaceAll("\n", "<br>")}</p>
<a href="${escape(button.url)}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:${button.color ?? "#15181a"};color:#ffffff;font-weight:600;text-decoration:none">${escape(button.label)}</a>
<p style="margin:24px 0 0;font-size:15px;color:#5d656a">${escape(footer)}</p>
</td></tr></table></body></html>`,
    attachments: [
      {
        filename: "picture.png",
        path: path.join(process.cwd(), "emails", picture.file),
        cid: "picture",
      },
    ],
  });
}

const awnings = ["audio", "desk", "kiln", "paper", "sap", "toys"];

/** The picture of a shop's stall. A vendor writes the metadata, so only known names count. */
export const stallPicture = (awning: unknown, state: "open" | "empty") =>
  `${awnings.find((a) => a === awning) ?? "sap"}-${state}.png`;
