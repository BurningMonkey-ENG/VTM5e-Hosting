import { createTransport } from "nodemailer";
import { expect, it } from "vitest";

import { removalEmail } from "./removal-email";

it.each([
  ["kept", "chose to keep it"],
  ["removed", "It was removed."],
  ["unanswered", "did not answer within 30 days"],
] as const)("tells a former player that a character was %s", async (outcome, text) => {
  const email = removalEmail("box@example.com", { email: "ana@example.com", name: "Mara", outcome });
  const { envelope, message } = await createTransport({ jsonTransport: true }).sendMail(email);
  expect(envelope).toEqual({ from: "box@example.com", to: ["ana@example.com"] });
  expect(JSON.parse(message).text).toContain("your character Mara.");
  expect(JSON.parse(message).text).toContain(text);
});
