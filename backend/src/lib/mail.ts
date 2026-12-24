import path from "node:path";
import { createTransport } from "nodemailer";

type Letter = {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  button: { label: string; url: string; color?: string };
  /** Why they get it, or what to do if they didn't expect it. */
  footer: string;
  /** A file in backend/emails, on a coloured band. */
  picture: { file: string; background: string };
};

export const siteUrl = process.env.SITE_URL!;

const transport = createTransport(process.env.SMTP_URL!);

const escape = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

/** One layout for every email: a picture, a heading, a paragraph and one button. */
export async function sendMail(letter: Letter) {
  const { to, replyTo, subject, text, button, footer, picture } = letter;
  const font = "font-family:'Schibsted Grotesk',Helvetica,Arial,sans-serif";
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to,
    replyTo,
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
