"use client";

import { Stuck } from "@/components/stuck";

export default function ErrorPage({ error }: { error: unknown }) {
  return <Stuck error={error} />;
}
