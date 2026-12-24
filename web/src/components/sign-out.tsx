import { signOut } from "@/app/actions";
import { Button } from "./button";

export function SignOut({ className }: { className?: string }) {
  return (
    <form action={signOut}>
      <Button type="submit" look="quiet" className={className}>
        Sign out
      </Button>
    </form>
  );
}
