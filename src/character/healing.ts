import { bloodValues, type Trackers, type Traits } from "./sheet";

/** Why a character cannot heal with the Blood now, or null. */
export function healProblem({ health, hunger }: Trackers): string | null {
  if (health.superficial === 0) return "There is no superficial Health damage to heal.";
  if (hunger >= 5) return "At Hunger 5 a vampire cannot heal. Feed first.";
  return null;
}

/** Healing after its Rouse check (docs/character-rules.md). The check never stops the healing. */
export function heal(trackers: Trackers, traits: Traits, hungrier: boolean): Trackers {
  const { health, hunger } = trackers;
  const healed = Math.min(health.superficial, bloodValues(traits.bloodPotency).mend);
  return {
    ...trackers,
    health: { ...health, superficial: health.superficial - healed },
    hunger: Math.min(5, hunger + (hungrier ? 1 : 0)),
  };
}

/** The empty Humanity boxes without a stain. */
export const cleanBoxes = ({ humanity, stains }: Trackers): number => 10 - humanity - stains;

/** Ends a character's stains, after a Remorse roll or by accepting the loss. */
export const clearStains = (trackers: Trackers, keepsHumanity: boolean): Trackers => ({
  ...trackers,
  humanity: Math.max(0, trackers.humanity - (keepsHumanity ? 0 : 1)),
  stains: 0,
});
