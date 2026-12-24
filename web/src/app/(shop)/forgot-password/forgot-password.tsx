"use client";

import { useState } from "react";
import { sendResetLink } from "@/app/actions";
import { Button } from "@/components/button";
import { Form } from "@/components/form";
import { PasswordPage } from "@/components/password-page";
import { TextField } from "@/components/text-field";

export function ForgotPassword({ as }: { as: "customer" | "vendor" }) {
  const [sentTo, setSentTo] = useState("");
  if (sentTo) {
    return (
      <PasswordPage
        title="Look in your inbox"
        text={`If ${sentTo} has an account, a link is on its way. It works for 15 minutes.`}
      >
        <Button look="quiet" className="min-h-14" onClick={() => setSentTo("")}>
          Use another email
        </Button>
      </PasswordPage>
    );
  }
  return (
    <PasswordPage
      title="Forgot your password?"
      text="Type your email and we send a link to choose a new one."
    >
      <Form
        action={(form) => sendResetLink(as, form)}
        button="Send me a link"
        onDone={(form) => setSentTo(String(form.get("email")))}
      >
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
        />
      </Form>
    </PasswordPage>
  );
}
