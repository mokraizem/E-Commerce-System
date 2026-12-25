"use client";

import { joinOffice } from "@/app/actions";
import { PasswordField } from "@/components/account-form";
import { Form } from "@/components/form";
import { PasswordPage } from "@/components/password-page";
import { TextField } from "@/components/text-field";

export function Join() {
  return (
    <PasswordPage
      title="Open the office"
      text="You were asked to run the market. Use the email that got the link, and choose a password."
    >
      <Form
        // The token stands after the #, which browsers don't send with the page request.
        action={(form) => joinOffice(window.location.hash.slice(1), form)}
        button="Open the office"
      >
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
        />
        <PasswordField isNew />
      </Form>
    </PasswordPage>
  );
}
