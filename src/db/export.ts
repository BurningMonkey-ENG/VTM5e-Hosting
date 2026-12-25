import "server-only";

import { check, userDb } from "./server";

/** Everything stored about the signed-in user. The database picks what belongs to them. */
export async function exportMyData(): Promise<{ characters: Record<string, unknown>[] } & Record<string, unknown>> {
  return check(await (await userDb()).rpc("export_my_data"));
}
