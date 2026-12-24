/** A path on this site, or the dashboard. Stops links like ?next=//evil.example from leaving it. */
export function safePath(path: string): string {
  return /^\/(?![/\\])[\w\-./]*$/.test(path) ? path : "/dashboard";
}
