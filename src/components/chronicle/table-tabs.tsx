import Link from "next/link";

import type { Table } from "@/db/chronicles";

/** Switches between the tables of a chronicle. `waiting` counts the characters to approve at each one. */
export function TableTabs(props: {
  chronicleId: string;
  tables: readonly Table[];
  current: string;
  waiting: ReadonlyMap<string, number>;
}) {
  const { chronicleId, tables, current, waiting } = props;
  return (
    <nav aria-label="Tables" className="flex flex-wrap gap-2">
      {tables.map((table) => {
        const count = waiting.get(table.id);
        return (
          <Link
            key={table.id}
            href={tablePath(chronicleId, table.id)}
            aria-current={table.id === current ? "page" : undefined}
            className="inline-flex min-h-11 max-w-full items-center gap-2 border-2 border-edge px-4 font-bold hover:bg-panel aria-[current=page]:border-bone aria-[current=page]:bg-bone aria-[current=page]:text-night"
          >
            <span dir="auto" className="truncate">{table.name}</span>
            {table.archived && <span className="shrink-0 text-sm font-normal">archived</span>}
            {count && <span className="shrink-0 text-sm font-normal">{count} to approve</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function tablePath(chronicleId: string, tableId: string): string {
  return `/chronicles/${chronicleId}?table=${tableId}`;
}
