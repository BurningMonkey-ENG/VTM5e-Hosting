/**
 * A path on this site, or the characters page. Stops links like ?next=//evil.example from leaving it.
 * No dots, because browsers read "/..//evil.example" as "//evil.example", which is another site.
 */
export function safePath(path: string): string {
  return /^(\/[\w-]+)+$/.test(path) ? path : "/characters";
}
