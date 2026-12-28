import { env } from "@/env.server";

const SENDER = "Colorwork <sign-in@mail.playcolorwork.com>";

interface SendSignInCodeOptions {
  code: string;
  email: string;
}

export async function sendSignInCode({ code, email }: SendSignInCodeOptions) {
  if (!env.RESEND_API_KEY) {
    throw new Error("Set RESEND_API_KEY to send sign-in codes");
  }

  const response = await fetch("https://api.resend.com/emails", {
    body: JSON.stringify({
      from: SENDER,
      html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <meta name="color-scheme" content="light dark">
    <style>:root { color-scheme: light dark; }</style>
  </head>
  <body style="margin:0;padding:16px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:20px">
    <p style="margin:0">Your Colorwork sign-in code</p>
    <p style="margin:8px 0;font-size:18px;font-weight:700;letter-spacing:1px;line-height:24px">${code}</p>
    <p style="margin:0">It works for 5 minutes. If you didn't ask for it, you can ignore this email.</p>
  </body>
</html>`,
      subject: `${code} is your Colorwork code`,
      text: `Your Colorwork sign-in code is ${code}. It works for 5 minutes.\n\nIf you didn't ask for it, you can ignore this email.`,
      to: email,
    }),
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      // Resend rejects requests without this.
      "User-Agent": "colorwork",
    },
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(`Resend refused a sign-in code (${response.status}): ${await response.text()}`);
  }
}
