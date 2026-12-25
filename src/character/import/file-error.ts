/** A file that cannot be imported. The message says why, and what to do. */
export class ImportError extends Error {}

export const NOT_A_SHEET =
  "This does not look like a V5 character sheet, so nothing was imported.";
