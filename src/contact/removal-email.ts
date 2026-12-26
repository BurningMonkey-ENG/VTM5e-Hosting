import type { RemovalAnswer } from "@/db/characters";

const OUTCOME: Record<RemovalAnswer["outcome"], string> = {
  kept: "The Storyteller chose to keep it. It has no link to you.",
  removed: "It was removed.",
  unanswered: "The Storyteller did not answer within 30 days, so the app removed it.",
};

/** Tells someone who deleted their account what happened to one of the characters they asked to remove. */
export function removalEmail(mailbox: string, { email, name, outcome }: Omit<RemovalAnswer, "id">) {
  return {
    from: { name: "V5 table", address: mailbox },
    // As an object, so that nothing in it can be read as a second address.
    to: { name: "", address: email },
    subject: "V5 table: your request to remove a character",
    text: [
      `When you deleted your account, you asked the Storyteller to remove your character ${name}.`,
      "",
      OUTCOME[outcome],
      "",
      "We kept your email address only to tell you this. The app now deletes it.",
    ].join("\n"),
  };
}
