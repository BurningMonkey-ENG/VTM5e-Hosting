import type { ReactNode } from "react";

export function FormPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-md gap-6">
      <h1 dir="auto" className="font-display text-5xl leading-none font-bold">{title}</h1>
      {children}
    </div>
  );
}

type Query = Promise<Record<string, string | string[] | undefined>>;

/** One value from the address bar, or an empty string. */
export async function queryValue(searchParams: Query, name: string): Promise<string> {
  const value = (await searchParams)[name];
  return typeof value === "string" ? value : "";
}
