import "server-only";

import { adminDb, check } from "./server";

/** Counts one message of the contact form. False when this hour's messages are used up. */
export async function takeContactSlot(): Promise<boolean> {
  return check(await adminDb().rpc("take_contact_slot"));
}
