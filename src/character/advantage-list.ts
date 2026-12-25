import type { AdvantageKind } from "./sheet";

/**
 * Names and dots of the official merits, backgrounds and flaws, for picking by name.
 * Names only: this repository holds no rules text. Source: the official wiki, vtm.paradoxwikis.com.
 */
type Entry = readonly [name: string, dots: number, most?: number];
interface Group {
  name: string;
  /** Set when only this clan can take them. */
  clan?: string;
  kinds: Partial<Record<AdvantageKind, readonly Entry[]>>;
}

const GROUPS: readonly Group[] = [
  {
    name: "Linguistics",
    kinds: {
      merit: [
        ["Linguistics", 1, 5],
      ],
      flaw: [
        ["Illiterate", 2],
      ],
    },
  },
  {
    name: "Looks",
    kinds: {
      merit: [
        ["Beautiful", 2], ["Stunning", 4], ["Semblance of the Methuselah", 1, 2], ["Famous Face", 1], ["Ingénue", 1],
        ["Remarkable Feature", 1], ["Up All Night", 2, 4], ["Scene Kid", 1],
      ],
      flaw: [
        ["Ugly", 1], ["Repulsive", 2], ["Stench", 1], ["Transparent", 1], ["Unblinking Visage", 2],
      ],
    },
  },
  {
    name: "Substance use",
    kinds: {
      merit: [
        ["High Functioning Addict", 1],
      ],
      flaw: [
        ["Addiction", 1], ["Hopeless Addiction", 2],
      ],
    },
  },
  {
    name: "Archaic",
    kinds: {
      merit: [
        ["Custodian of History", 1],
      ],
      flaw: [
        ["Living in the Past", 1], ["Archaic", 2], ["Grief Phobia", 1], ["Old Tricks", 1],
      ],
    },
  },
  {
    name: "Bonding",
    kinds: {
      merit: [
        ["Bond Resistance", 1, 3], ["Short Bond", 2], ["Unbondable", 5], ["Bonds of Fealty", 3], ["Enduring Bond", 1],
      ],
      flaw: [
        ["Bond Junkie", 1], ["Long Bond", 1], ["Bondslave", 2], ["Two Masters", 1],
      ],
    },
  },
  {
    name: "Feeding",
    kinds: {
      merit: [
        ["Bloodhound", 1], ["Iron Gullet", 3], ["Vessel Recognition", 1], ["Drive-thru", 1],
      ],
      flaw: [
        ["Prey Exclusion", 1], ["Methuselah's Thirst", 1], ["Farmer", 2], ["Organovore", 2], ["Vein Tapper", 1],
        ["Outdated Preference", 2], ["Resonance Sensitivity", 1], ["Resonance Mimic", 2], ["Sloppy Feeder", 2],
      ],
    },
  },
  {
    name: "Mythic",
    kinds: {
      merit: [
        ["Eat Food", 2], ["Cold Dead Hunger", 3], ["Pack Diablerie", 2], ["Luck of the Devil", 4], ["Nuit Mode", 2],
        ["Object of Power", 1, 3], ["Ley Line Leach", 1], ["Persistent Blush", 3],
      ],
      flaw: [
        ["Folkloric Bane", 1], ["Folkloric Block", 1], ["Stigmata", 1], ["Stake Bait", 2], ["Starving Decay", 2],
        ["Cursed Object", 1], ["Twice Cursed", 2], ["Resistant Blush", 1], ["Land Locked", 1], ["Corpse Flesh", 2],
      ],
    },
  },
  {
    name: "Psychological",
    kinds: {
      merit: [
        ["Unholy Will", 2, 4], ["Zealotry", 1, 3], ["Penitence", 1, 5], ["Soothed Beast", 1], ["False Love", 1],
      ],
      flaw: [
        ["Beacon of Profanity", 1], ["Crisis of Faith", 1], ["Horrible Scars of Penitence", 1], ["Groveling Worm", 2],
      ],
    },
  },
  {
    name: "Blood ties and diablerie",
    kinds: {
      merit: [
        ["Consanguineous Sense", 2], ["Consanguineous Influence", 2], ["Sins of the Father", 2, 3],
      ],
      flaw: [
        ["Blatant Diablerist", 1], ["Inherited Bane", 2], ["Disease Vector", 1], ["Plaguebringer", 1, 2],
      ],
    },
  },
  {
    name: "Other",
    kinds: {
      merit: [
        ["Check the Trunk", 1], ["Side Hustler", 2], ["Tempered Will", 3], ["Untouchable", 5],
        ["Mystic of the Void", 1, 2],
      ],
      flaw: [
        ["Knowledge Hungry", 1], ["Prestation Debts", 1], ["Risk-Taker", 1], ["Weak-Willed", 2],
      ],
    },
  },
  {
    name: "Cults",
    kinds: {
      merit: [
        ["Apocryphal Texts", 1], ["Inspired Artist", 2], ["Traveling Preacher", 2], ["Memories of the Fallen", 2],
        ["Streamer", 2], ["Gardener", 1, 5], ["Dark Mother's Song", 2], ["Fire Resistant", 1], ["Vigilant", 2],
        ["Fixer", 2], ["Go to Ground", 1], ["Insidious Whispers", 2], ["Gematria", 1], ["Bull-Slayer", 3],
        ["Bargainer", 1], ["Archangel's Grace", 3],
      ],
      flaw: [
        ["Excommunicated", 1, 2], ["Faithless", 2], ["Ashe Addiction", 2], ["Schism", 1], ["False Alarm", 1],
        ["Empty", 1], ["Failed Initiate", 1], ["Yearning", 1],
      ],
    },
  },
  {
    name: "Caitiff",
    clan: "Caitiff",
    kinds: {
      merit: [
        ["Favored Blood", 4], ["Mark of Caine", 2], ["Mockingbird", 3], ["Sun-Scarred", 5], ["Uncle Fangs", 3],
      ],
      flaw: [
        ["Befouling Vitae", 2], ["Clan Curse", 2], ["Debt Peon", 2], ["Liquidator", 1], ["Muddled Blood", 1],
        ["Walking Omen", 2], ["Word-Scarred", 1],
      ],
    },
  },
  {
    name: "Thin-blood",
    clan: "Thin-blood",
    kinds: {
      merit: [
        ["Anarch Comrades", 1], ["Camarilla Contact", 1], ["Catenating Blood", 1], ["Day Drinker", 1],
        ["Discipline Affinity", 1], ["Lifelike", 1], ["Thin-blood Alchemist", 1], ["Vampiric Resilience", 1],
        ["Abhorrent Blood", 1], ["Faith-Proof", 1], ["Low Appetite", 1], ["Lucid Dreamer", 1], ["Mortality's Mien", 1],
        ["Swift Feeder", 1],
      ],
      flaw: [
        ["Shunned by the Anarchs", 1], ["Branded by the Camarilla", 1], ["Bestial Temper", 1], ["Clan Curse", 1],
        ["Vitae Dependency", 1], ["Dead Flesh", 1], ["Baby Teeth", 1], ["Mortal Frailty", 1], ["Heliophobia", 1],
        ["Night Terrors", 1], ["Plague Bearers", 1], ["Sloppy Drinker", 1], ["Sun-Faded", 1], ["Supernatural Tell", 1],
        ["Twilight Presence", 1], ["Unending Hunger", 1],
      ],
    },
  },
  {
    name: "Allies",
    kinds: {
      background: [
        ["Allies", 2, 5],
      ],
      flaw: [
        ["Enemy", 1, 5],
      ],
    },
  },
  {
    name: "Contacts",
    kinds: {
      background: [
        ["Contacts", 1, 3],
      ],
    },
  },
  {
    name: "Fame",
    kinds: {
      background: [
        ["Fame", 1, 5], ["Influencer", 1], ["Enduring Fame", 1],
      ],
      flaw: [
        ["Dark Secret", 1, 5], ["Infamy", 1, 5], ["Banned From", 1, 3],
      ],
    },
  },
  {
    name: "Influence",
    kinds: {
      background: [
        ["Influence", 1, 5],
      ],
      flaw: [
        ["Disliked", 1], ["Despised", 2],
      ],
    },
  },
  {
    name: "Haven",
    kinds: {
      background: [
        ["Haven", 1, 3], ["Hidden Armory", 1, 5], ["Cell", 1, 5], ["Watchmen", 1, 5], ["Laboratory", 1, 5],
        ["Library", 1, 5], ["Location", 1], ["Luxury", 1], ["Postern", 1, 5], ["Security System", 1, 5],
        ["Surgery", 1], ["Warding", 1, 5], ["Holy Ground", 1], ["Shrine", 1, 3], ["Business Establishment", 2, 3],
        ["Furcus", 1, 3], ["Machine Shop", 1, 5], ["Mobile", 1, 3], ["Armored", 1], ["Smugglers Stash", 1, 2],
        ["Spare Plates", 2],
      ],
      flaw: [
        ["No Haven", 1], ["Creepy", 1], ["Haunted", 1, 5], ["Compromised", 2], ["Shared", 1, 2], ["On the Rails", 1],
        ["Temperamental", 1],
      ],
    },
  },
  {
    name: "Herd",
    kinds: {
      background: [
        ["Herd", 1, 5],
      ],
      flaw: [
        ["Obvious Predator", 2],
      ],
    },
  },
  {
    name: "Mask",
    kinds: {
      background: [
        ["Mask", 1, 2], ["Zeroed", 1], ["Cobbler", 1],
      ],
      flaw: [
        ["Known Corpse", 1], ["Known Blankbody", 2],
      ],
    },
  },
  {
    name: "Mawla",
    kinds: {
      background: [
        ["Mawla", 1, 5],
      ],
      flaw: [
        ["Adversary", 1, 5], ["Secret Master", 1], ["Shameful Childe", 1], ["Touchstone Embraced by Your Enemies", 2],
      ],
    },
  },
  {
    name: "Resources",
    kinds: {
      background: [
        ["Resources", 1, 5],
      ],
      flaw: [
        ["Destitute", 1],
      ],
    },
  },
  {
    name: "Retainers",
    kinds: {
      background: [
        ["Retainers", 1, 3],
      ],
      flaw: [
        ["Stalkers", 1],
      ],
    },
  },
  {
    name: "Status",
    kinds: {
      background: [
        ["Status", 1, 5], ["City Secrets", 1, 3],
      ],
      flaw: [
        ["Suspect", 1], ["Shunned", 2], ["Mortal Pretender", 1],
      ],
    },
  },
];

export interface AdvantageOption {
  name: string;
  /** The lowest and highest rating it can have. */
  min: number;
  max: number;
}
export interface AdvantageGroup {
  name: string;
  options: AdvantageOption[];
}

/** What a character of this clan can pick of one kind, by group. */
export function advantageGroups(kind: AdvantageKind, clan: string): AdvantageGroup[] {
  return GROUPS.filter((group) => group.clan === undefined || group.clan === clan)
    .map((group) => ({
      name: group.name,
      options: (group.kinds[kind] ?? []).map(([name, min, max = min]) => ({ name, min, max })),
    }))
    .filter((group) => group.options.length > 0);
}

/**
 * Splits a name on the sheet into the listed entry and the player's own detail, as in "Contacts (a journalist)".
 * Returns undefined for homebrew and anything else that is not listed.
 */
export function readAdvantage(
  kind: AdvantageKind,
  clan: string,
  name: string,
): { option: AdvantageOption; detail: string } | undefined {
  const [, base = name, detail = ""] = /^(.+?) \((.*)\)$/.exec(name) ?? [];
  const option = advantageGroups(kind, clan)
    .flatMap((group) => group.options)
    .find((entry) => entry.name.toLowerCase() === base.trim().toLowerCase());
  return option && { option, detail };
}

export const writeAdvantage = (name: string, detail: string): string => (detail ? `${name} (${detail})` : name);
