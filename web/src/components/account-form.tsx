"use client";

import { type ComponentProps, useState } from "react";
import { Button } from "./button";
import { Form } from "./form";
import { TextField } from "./text-field";

type Props = Omit<ComponentProps<typeof Form>, "children"> & {
  /** A new account also asks for a name and a new password. */
  isNew?: boolean;
};

export function AccountForm({ isNew, ...props }: Props) {
  return (
    <Form {...props}>
      {isNew && <TextField label="Name" name="name" autoComplete="name" />}
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <PasswordField isNew={isNew} />
    </Form>
  );
}

export function PasswordField({ isNew }: { isNew?: boolean }) {
  const [seen, setSeen] = useState(false);
  return (
    <TextField
      label="Password"
      name="password"
      type={seen ? "text" : "password"}
      autoComplete={isNew ? "new-password" : "current-password"}
      extra={
        <Button
          look="quiet"
          aria-pressed={seen}
          aria-label="Show password"
          onClick={() => setSeen(!seen)}
          className="absolute top-1/2 right-3 -translate-y-1/2 text-ink"
        >
          {seen ? "Hide" : "Show"}
        </Button>
      }
    />
  );
}
