import { checkCreation } from "../character/creation";
import type { Traits } from "../character/sheet";

/** Live check of a new character against the creation limits. */
export function CreationLimits({ traits }: { traits: Traits }) {
  const checks = checkCreation(traits);
  const over = checks.some((check) => check.over);
  return (
    <section aria-label="Creation limits" className={`grid gap-3 border-2 p-4 ${over ? "border-blood" : "border-line"}`}>
      <h2 className="font-display text-2xl leading-none font-bold">Creation limits</h2>
      <dl className="grid gap-x-8 gap-y-3 md:grid-cols-2">
        {checks.map(({ area, rule, status, over }) => (
          <div key={area} className="min-w-0">
            <dt className="font-bold">{area}</dt>
            <dd className={over ? "font-bold" : ""}>
              {over && <span className="mr-2 bg-blood px-1.5">Too many</span>}
              {status}
            </dd>
            <dd className="text-sm text-ash">{rule}.</dd>
          </div>
        ))}
      </dl>
      <p role="status">
        {over ? "Bring this within the limits to send the character for approval." : ""}
      </p>
    </section>
  );
}
