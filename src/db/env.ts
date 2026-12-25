/** Supabase settings. Vercel fills them in through the Supabase integration. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False on a machine without a database. The dice tray still works there. */
export const hasDatabase = SUPABASE_URL !== "" && SUPABASE_PUBLIC_KEY !== "";
