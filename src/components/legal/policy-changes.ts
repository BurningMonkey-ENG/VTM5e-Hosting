export type Policy = "privacy" | "terms";

export interface PolicyChange {
  date: string;
  policies: readonly Policy[];
  /** What it means for the reader, in a sentence or two. Everyone with an account sees it. */
  text: string;
}

/**
 * Every change to the privacy policy or terms that people should know about, oldest first. Adding one at the end
 * updates the date on the page and shows a notice to everyone with an account. Leave out typing mistakes.
 * Never remove or reorder them: the database remembers how many each person has seen.
 */
export const POLICY_CHANGES: readonly PolicyChange[] = [
  {
    date: "25 December 2026",
    policies: ["privacy", "terms"],
    text: "The app now has a privacy policy and terms. They say what we store, who sees it, what your Storyteller keeps, and how to delete your account.",
  },
  {
    date: "25 December 2026",
    policies: ["privacy"],
    text: "You can now download your data from your account page. The file says which of your characters have Storyteller notes, but not what the notes say.",
  },
];

export const POLICY_VERSION = POLICY_CHANGES.length;

/** The changes that someone has not seen yet. */
export function unseenChanges(seen: number): readonly PolicyChange[] {
  return POLICY_CHANGES.slice(seen);
}

export function lastChange(policy: Policy): PolicyChange {
  return POLICY_CHANGES.findLast((change) => change.policies.includes(policy))!;
}
