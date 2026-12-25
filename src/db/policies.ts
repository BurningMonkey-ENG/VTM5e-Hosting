import "server-only";

import { check, userDb } from "./server";

/** The version of the policies that the user last saw, or 0. */
export async function policiesSeen(userId: string): Promise<number> {
  const result = await (await userDb()).from("policy_reads").select("version").eq("user_id", userId).maybeSingle();
  const row = check(result) as typeof result.data;
  return row?.version ?? 0;
}

export async function markPoliciesSeen(version: number): Promise<void> {
  check(await (await userDb()).rpc("read_policies", { p_version: version }));
}
