/**
 * A path on this site, or the dashboard. Stops links like ?next=//evil.example from leaving it.
 * No dots, because browsers read "/..//evil.example" as "//evil.example", which is another site.
 */
export function safePath(path: string): string {
  return /^(\/[\w-]+)+$/.test(path) ? path : "/dashboard";
}
