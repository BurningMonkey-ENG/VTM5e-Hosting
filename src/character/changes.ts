import { parseStory, parseTrackers, parseTraits, type Story, type Trackers, type Traits } from "./sheet";

/** The parts of a character that people edit. */
export interface Sheet {
  name: string;
  traits: Traits;
  trackers: Trackers;
  story: Story;
}

/**
 * What to save so that `edited` lands on top of `current`, or null when both changed the same part.
 * `base` is what the browser showed before the edit. The player and the Storyteller can have the same
 * sheet open, so a change to one part must not undo or block a change to another.
 * `base` and `edited` come from the browser and may leave parts out.
 */
export function mergeChanges(current: Sheet, base: unknown, edited: unknown): Partial<Sheet> | null {
  const before = record(base);
  const after = record(edited);
  const changes: Partial<Sheet> = {};

  if (typeof after.name === "string" && after.name !== before.name) {
    if (before.name !== current.name) return null;
    changes.name = after.name;
  }
  if (after.story) {
    const story = parseStory(after.story);
    const old = parseStory(before.story);
    if (!same(story, old)) {
      if (!same(old, current.story)) return null;
      changes.story = story;
    }
  }
  if (after.traits) {
    const traits = parseTraits(after.traits);
    const old = parseTraits(before.traits);
    if (!same(traits, old)) {
      if (!same(old, current.traits)) return null;
      changes.traits = traits;
    }
  }

  const trackers = parseTrackers(
    after.trackers ? mergeTrackers(current.trackers, record(before.trackers), record(after.trackers)) : current.trackers,
    changes.traits ?? current.traits, // Lower Stamina or Resolve can leave less room for damage.
  );
  if (!same(trackers, current.trackers)) changes.trackers = trackers;
  return changes;
}

/** Takes over only the numbers that changed, so marking Hunger keeps damage someone else just marked. */
function mergeTrackers(current: Trackers, before: Record<string, unknown>, after: Record<string, unknown>): unknown {
  const pick = (now: number, old: unknown, next: unknown) => (next === undefined || next === old ? now : next);
  const damage = (key: "health" | "willpower") => {
    const old = record(before[key]);
    const next = record(after[key]);
    return {
      superficial: pick(current[key].superficial, old.superficial, next.superficial),
      aggravated: pick(current[key].aggravated, old.aggravated, next.aggravated),
    };
  };
  return {
    health: damage("health"),
    willpower: damage("willpower"),
    hunger: pick(current.hunger, before.hunger, after.hunger),
    humanity: pick(current.humanity, before.humanity, after.humanity),
    stains: pick(current.stains, before.stains, after.stains),
  };
}

/** Parsed sheets always list their fields in the same order. */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}
