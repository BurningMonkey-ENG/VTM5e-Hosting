"use server";

import { revalidatePath } from "next/cache";

import { POLICY_VERSION } from "@/components/legal/policy-changes";
import { requireUser } from "@/db/auth";
import { markPoliciesSeen } from "@/db/policies";
import type { FormState } from "./auth";
import { field } from "./result";

/** Takes the version that was on the screen, which can be older than the newest one. */
export async function markPoliciesSeenAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser("/");
  const version = Number(field(form, "version"));
  if (Number.isInteger(version) && version >= 1 && version <= POLICY_VERSION) await markPoliciesSeen(version);
  revalidatePath("/", "layout");
  return { done: true };
}
