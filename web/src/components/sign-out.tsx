export function SignOut({ className }: { className?: string }) {
  return (
    <form action="/sign-out" method="post">
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
