"use client";

import Link from "next/link";
import { savePassword } from "@/app/actions";
import { PasswordField } from "@/components/account-form";
import { Form } from "@/components/form";
import { PasswordPage } from "@/components/password-page";

export function NewPassword() {
  return (
    <PasswordPage title="Choose a new password" text="At least 8 characters.">
      <Form
        // The token stands after the #, which browsers don't send with the page request.
        action={(form) => savePassword(window.location.hash.slice(1), form)}
        button="Save and sign in"
        footer={
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center self-start underline underline-offset-3"
          >
            Send me a new link
          </Link>
        }
      >
        <PasswordField isNew />
      </Form>
    </PasswordPage>
  );
}
