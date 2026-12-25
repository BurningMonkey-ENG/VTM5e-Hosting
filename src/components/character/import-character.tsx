"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { importCharacterAction } from "@/actions/characters";
import { ImportError } from "@/character/import/file-error";
import type { ImportedSheet } from "@/character/import/match-sheet";
import { templateCsv } from "@/character/import/template";
import { buttonClass, ErrorNote, inputClass, primaryClass } from "@/components/ui/forms";

/** Reads a sheet from a file, shows what was found, and saves it as a draft once the player agrees. */
export function ImportCharacter() {
  const router = useRouter();
  const id = useId();
  const [found, setFound] = useState<ImportedSheet | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function read(file: File) {
    setBusy(true);
    setError(null);
    setFound(null);
    try {
      // Loaded only now, because the readers are large and few visits need them.
      const { readSheetFile } = await import("@/character/import/read-file");
      const result = await readSheetFile(file);
      setFound(result);
      setName(result.sheet.name);
    } catch (problem) {
      setError(problem instanceof ImportError ? problem.message : "The file could not be read. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function save() {
    if (!found) return;
    setBusy(true);
    setError(null);
    try {
      const result = await importCharacterAction(name, found.sheet);
      if (result.ok) return router.push(`/characters/${result.value}`);
      setError(result.error);
    } catch {
      setError("The character was not saved. Check your connection and try again.");
    }
    setBusy(false);
  }

  function downloadTemplate() {
    const link = document.createElement("a");
    // The mark at the start makes Excel read the file as UTF-8.
    link.href = URL.createObjectURL(new Blob(["\ufeff", templateCsv()], { type: "text/csv" }));
    link.download = "v5-character-template.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4">
      <h2 id={`${id}-title`} className="text-2xl font-bold">
        Import a sheet
      </h2>
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-file`} className="font-bold">
          Fillable PDF or spreadsheet
        </label>
        <input
          id={`${id}-file`}
          type="file"
          accept=".pdf,.xlsx,.csv"
          disabled={busy}
          aria-describedby={`${id}-hint`}
          className={`${inputClass} py-2 file:mr-3 file:cursor-pointer file:border-0 file:bg-transparent file:font-bold file:text-bone file:underline`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ""; // So the same file can be picked again after a fix.
            if (file) void read(file);
          }}
        />
        <p id={`${id}-hint`} className="text-ash">
          .pdf, .xlsx or .csv. The file is read on your device and is not uploaded. Files with macros are refused.
        </p>
      </div>
      <button type="button" className="min-h-11 cursor-pointer justify-self-start underline" onClick={downloadTemplate}>
        Download an empty spreadsheet to fill in
      </button>
      {busy && !found && <p role="status">Reading the file…</p>}
      {found && (
        <form
          className="grid gap-4 border-2 border-line p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <p role="status" className="font-bold">
            This is a V5 sheet. {summary(found)}
          </p>
          {found.missing.length > 0 && (
            <p className="text-ash">Not found or not certain, so check these yourself: {found.missing.join(", ")}.</p>
          )}
          <label className="grid gap-1.5">
            <span className="font-bold">Name</span>
            <input dir="auto" className={inputClass} value={name} required maxLength={60} onChange={(event) => setName(event.target.value)} />
          </label>
          <button type="submit" className={primaryClass} disabled={busy}>
            Import as a draft
          </button>
          <p className="text-sm text-ash">
            You can change everything before you send it for approval. If its dots cost more than the starting XP, fill in “XP from
            earlier play” on the sheet.
          </p>
        </form>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  );
}

function summary({ sheet: { traits } }: ImportedSheet): string {
  const skills = Object.values(traits.skills).filter((skill) => skill.dots > 0).length;
  const parts = [
    "9 attributes",
    count(skills, "skill"),
    count(traits.disciplines.length, "Discipline"),
    count(traits.advantages.length, "merit, background or flaw", "merits, backgrounds and flaws"),
  ];
  return `Found ${parts.join(", ")}.`;
}

const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;
