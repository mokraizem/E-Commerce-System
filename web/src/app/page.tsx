import { ClickCheck } from "./click-check";

// Temporary page. It only proves the setup, and the real home page replaces it.
export default function Home() {
  return (
    <main className="p-12">
      <h1 className="text-5xl font-bold">Market</h1>
      <p className="my-6">The Docker setup works.</p>
      <ClickCheck />
    </main>
  );
}
