export const MAX_MESSAGE = 4000;

export interface ContactMessage {
  /** Where the answer goes. */
  email: string;
  message: string;
  /** Set when the writer is logged in, which shows whose account a request is about. */
  username: string | null;
}

/** What to tell the writer when the form is not filled in right, or null. */
export function contactProblem({ email, message }: { email: string; message: string }): string | null {
  // One address only: a comma or a line break could add more people to the answer.
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
    return "Enter the email address where we can answer you.";
  }
  if (message === "") return "Write your message.";
  if (message.length > MAX_MESSAGE) return `Use at most ${MAX_MESSAGE} characters.`;
  return null;
}

/** The email that lands in our mailbox. It goes from the mailbox to itself, and an answer goes to the writer. */
export function contactEmail(mailbox: string, { email, message, username }: ContactMessage) {
  return {
    from: { name: "V5 table contact form", address: mailbox },
    to: mailbox,
    replyTo: email,
    subject: username ? `V5 table: message from ${username}` : "V5 table: message from a visitor",
    text: [
      `Answer to: ${email}`,
      username ? `Logged in as: ${username}` : "Not logged in, so check who this is before acting on an account.",
      "",
      message,
    ].join("\n"),
  };
}
