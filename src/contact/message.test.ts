import { createTransport } from "nodemailer";
import { describe, expect, it } from "vitest";

import { contactEmail, contactProblem, MAX_MESSAGE } from "./message";

describe("contact form", () => {
  it("accepts one address and a message", () => {
    expect(contactProblem({ email: "ana+v5@mail.example.com", message: "Hi" })).toBeNull();
  });

  it.each(["", "ana", "ana@example", "a@example.com,b@example.com", "a@example.com\nBcc: b@example.com", "<a@example.com>"])(
    "refuses %j as an address",
    (email) => expect(contactProblem({ email, message: "Hi" })).toMatch("email address"),
  );

  it("refuses an empty or very long message", () => {
    expect(contactProblem({ email: "ana@example.com", message: "" })).toMatch("Write");
    expect(contactProblem({ email: "ana@example.com", message: "a".repeat(MAX_MESSAGE + 1) })).toMatch("at most");
  });

  it("goes to the mailbox only, with the writer as the one to answer", async () => {
    const email = contactEmail("box@example.com", { email: "ana@example.com", message: "Hi\nBcc: x@example.com", username: "Ana" });
    const { envelope, message } = await createTransport({ jsonTransport: true }).sendMail(email);
    expect(envelope).toEqual({ from: "box@example.com", to: ["box@example.com"] });
    expect(JSON.parse(message)).toMatchObject({
      replyTo: [{ address: "ana@example.com" }],
      subject: "V5 table: message from Ana",
      text: "Answer to: ana@example.com\nLogged in as: Ana\n\nHi\nBcc: x@example.com",
    });
  });
});
