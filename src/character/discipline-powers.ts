import type { DisciplineName } from "./origins";

/**
 * Names and levels of the official Discipline powers, for picking by name.
 * Names only: this repository holds no rules text. Source: the official wiki, vtm.paradoxwikis.com.
 */
type Entry = readonly [level: number, name: string, needs?: readonly [DisciplineName, number]];

const POWERS: Record<DisciplineName, readonly Entry[]> = {
  Animalism: [
    [1, "Bond Famulus"], [1, "Sense the Beast"], [2, "Animal Messenger", ["Auspex", 1]], [2, "Atavism"],
    [2, "Feral Whispers"], [2, "Leash the Beast", ["Fortitude", 1]], [2, "Tracing the Blood"],
    [3, "Animal Succulence"], [3, "Augury", ["Auspex", 1]], [3, "Awaken the Parasite"],
    [3, "Messenger's Command", ["Dominate", 1]], [3, "Plague of Beasts"], [3, "Quell the Beast"],
    [3, "Scent of Prey"], [3, "Unliving Hive", ["Obfuscate", 2]], [4, "Subsume the Spirit"], [4, "Sway the Flock"],
    [5, "Animal Dominion"], [5, "Coax the Bestial Temper"], [5, "Drawing Out the Beast"], [5, "Spirit Walk"],
  ],
  Auspex: [
    [1, "Heightened Senses"], [1, "Sense the Unseen"], [2, "Panacea", ["Fortitude", 1]], [2, "Premonition"],
    [2, "Reveal Temperament"], [2, "Unerring Pursuit", ["Dominate", 1]], [3, "Fatal Flaw", ["Oblivion", 1]],
    [3, "Haruspex", ["Oblivion", 1]], [3, "Read the Room"], [3, "Reveal the Invisible Leash"], [3, "Scry the Soul"],
    [3, "Share the Senses"], [3, "Vermin Vision", ["Animalism", 2]], [4, "Heart Laid Bare"], [4, "Spirit's Touch"],
    [5, "Clairvoyance"], [5, "Possession", ["Dominate", 3]], [5, "Telepathy"],
    [5, "Unburdening the Bestial Soul", ["Dominate", 3]],
  ],
  "Blood Sorcery": [
    [1, "A Taste for Blood"], [1, "Corrosive Vitae"], [1, "Koldunic Sorcery"], [1, "Shape the Sanguine Sacrament"],
    [2, "Blood's Curse"], [2, "Extinguish Vitae"], [2, "Scour Secrets"], [2, "Vinculum Magnum"],
    [3, "Blood of Potency"], [3, "Ripples of the Heart"], [3, "Scorpion's Touch"], [3, "Transitive Bond"],
    [4, "Blood Aegis"], [4, "Fulminating Vitae"], [4, "Marionette"], [4, "Theft of Vitae"], [5, "Baal's Caress"],
    [5, "Cauldron of Blood"], [5, "Reclamation of Vitae"],
  ],
  Celerity: [
    [1, "Cat's Grace"], [1, "Fluent Swiftness"], [1, "Rapid Reflexes"], [2, "Fleetness"], [2, "Rush Job"],
    [3, "A Thousand Cuts"], [3, "Blink"], [3, "Traversal"], [3, "Weaving"], [4, "Blurred Momentum"],
    [4, "Draught of Elegance"], [4, "Faster than Light"], [4, "Unerring Aim", ["Auspex", 2]],
    [4, "Unseen Strike", ["Obfuscate", 4]], [5, "Lightning Strike"], [5, "Split Second"],
  ],
  Dominate: [
    [1, "Cloud Memory"], [1, "Compel"], [1, "Slavish Devotion", ["Fortitude", 1]],
    [2, "Dementation", ["Obfuscate", 2]], [2, "Domitor's Favor"], [2, "Mesmerize"], [2, "The Stolen Voice"],
    [3, "Chain of Command"], [3, "Forgetful Mind"], [3, "Submerged Directive"],
    [4, "Ancestral Dominion", ["Blood Sorcery", 2]], [4, "Implant Suggestion", ["Presence", 1]], [4, "Rationalize"],
    [4, "Tabula Rasa"], [5, "Lethe's Call"], [5, "Mass Manipulation"], [5, "Terminal Decree"],
  ],
  Fortitude: [
    [1, "Fluent Endurance"], [1, "Resilience"], [1, "Unswayable Mind"], [2, "Earth's Perseverance"],
    [2, "Enduring Beasts", ["Animalism", 1]], [2, "Invigorating Vitae", ["Auspex", 1]],
    [2, "Obdurate", ["Potence", 2]], [2, "Self-Assurance"], [2, "Toughness"], [3, "Calloused Soul"],
    [3, "Defy Bane"], [3, "Fortify the Inner Façade"], [3, "Seal the Beast's Maw"], [3, "Valeren", ["Auspex", 1]],
    [4, "Draught of Endurance"], [4, "Gorgon's Scales"], [4, "Shatter"], [5, "Flesh of Marble"], [5, "Meat Shields"],
    [5, "Prowess from Pain"],
  ],
  Obfuscate: [
    [1, "Cloak of Shadows"], [1, "Ensconce"], [1, "Mask of Ages"], [1, "Silence of Death"], [2, "Cache"],
    [2, "Chimerstry", ["Presence", 1]], [2, "Doubletalk", ["Auspex", 1]], [2, "Ghost's Passing", ["Animalism", 1]],
    [2, "Unseen Passage"], [2, "Ventriloquism", ["Auspex", 2]], [3, "Fata Morgana", ["Presence", 2]],
    [3, "Ghost in the Machine"], [3, "Guise of the Departed", ["Oblivion", 1]], [3, "Mask of a Thousand Faces"],
    [3, "Mask of Isolation", ["Dominate", 1]], [3, "Mental Maze", ["Dominate", 1]],
    [3, "Mind Masque", ["Dominate", 2]], [4, "Conceal", ["Auspex", 3]], [4, "Seclusion", ["Dominate", 1]],
    [4, "Vanish"], [5, "Cloak the Gathering"], [5, "Impostor's Guise"],
  ],
  Oblivion: [
    [1, "Ashes to Ashes"], [1, "Binding Fetter"], [1, "Oblivion Sight"], [1, "Shadow Cloak"],
    [2, "Arms of Ahriman", ["Potence", 2]], [2, "Fatal Precognition", ["Auspex", 2]],
    [2, "Fatal Prediction", ["Auspex", 2]], [2, "Shadow Cast"], [2, "Where the Veil Thins"], [3, "Aura of Decay"],
    [3, "Passion Feast", ["Fortitude", 2]], [3, "Shadow Perspective"], [3, "Shadow Servant", ["Auspex", 1]],
    [3, "Touch of Oblivion"], [4, "Necrotic Plague"], [4, "Profane the Sanctified"], [4, "Stygian Shroud"],
    [4, "Umbrous Clutch"], [5, "Shadow Step"], [5, "Skuld Fulfilled"], [5, "Tenebrous Avatar"],
    [5, "The Darkness Within"], [5, "Withering Spirit"],
  ],
  Potence: [
    [1, "Fluent Strength"], [1, "Lethal Body"], [1, "Soaring Leap"], [2, "Prowess"], [2, "Relentless Grasp"],
    [3, "Brutal Feed"], [3, "Exuberance"], [3, "Spark of Rage", ["Presence", 3]], [3, "Uncanny Grip"],
    [3, "Wrecker"], [4, "Crash Down"], [4, "Draught of Might"], [5, "Earth Shock"], [5, "Fist of Caine"],
    [5, "Subtle Hammer"],
  ],
  Presence: [
    [1, "Awe"], [1, "Daunt"], [1, "Eyes of the Serpent", ["Protean", 1]], [2, "Lingering Kiss"], [2, "Melpominee"],
    [2, "Predator's Lure"], [3, "Clear the Field", ["Dominate", 3]], [3, "Dread Gaze"], [3, "Entrancement"],
    [3, "Invigorating Display"], [3, "Passion Leech", ["Auspex", 2]], [3, "Thrown Voice", ["Auspex", 1]],
    [3, "True Love's Face", ["Obfuscate", 3]], [4, "Inflame Desire", ["Obfuscate", 1]],
    [4, "Irresistible Voice", ["Dominate", 1]], [4, "Magnum Opus", ["Auspex", 3]], [4, "Suffuse the Edifice"],
    [4, "Summon"], [4, "Wingman"], [5, "Majesty"], [5, "Star Magnetism"],
  ],
  Protean: [
    [1, "Eyes of the Beast"], [1, "Squirm"], [1, "Weight of the Feather"], [2, "Feral Weapons"],
    [2, "Serpent's Kiss"], [2, "The False Sip", ["Fortitude", 1]], [2, "Vicissitude", ["Dominate", 2]],
    [3, "Earth Meld"], [3, "Fleshcrafting", ["Dominate", 2]], [3, "Masque of Death", ["Oblivion", 2]],
    [3, "Shapechange"], [3, "Visceral Absorption", ["Blood Sorcery", 2]], [4, "Horrid Form", ["Dominate", 2]],
    [4, "Metamorphosis"], [5, "Blood Form", ["Blood Sorcery", 2]], [5, "Face of the Victim"], [5, "Master of Forms"],
    [5, "Mist Form"], [5, "One with the Land", ["Animalism", 2]], [5, "Swarm"],
    [5, "The Heart of Darkness", ["Fortitude", 2]], [5, "The Unfettered Heart"],
  ],
  "Thin-Blood Alchemy": [
    [1, "Body Paint"], [1, "Checkout Time"], [1, "Elevate"], [1, "Far Reach"], [1, "Food Stain"],
    [1, "Gaoler's Bane"], [1, "Haze"], [1, "Mercurian Tongue"], [1, "Plug-In"], [1, "Portable Shade"],
    [1, "Speak From the Heart"], [2, "Advanced Torpor"], [2, "Blacklight Surprise"], [2, "Blood of Mandagloire"],
    [2, "Blue State"], [2, "Counterfeit Discipline"], [2, "Envelop"], [2, "Friends List"], [2, "Mirror of Trust"],
    [2, "Red's Flaming Hot Sauce"], [2, "Whiff-Its"], [3, "Bleed Out"], [3, "Chemically-Induced Flashback"],
    [3, "Concoct Ashe"], [3, "Defractionate"], [3, "Diamond Skin"], [3, "Fang-Stinger"], [3, "Fireskin"],
    [3, "Freezer Fluid"], [3, "Hospital Chains"], [3, "Mandagloire"], [3, "Martian Purity"], [3, "Mask Off"],
    [3, "On-Demand Sunburn"], [3, "Profane Hieros Gamos"], [3, "Rumor"], [3, "Saraimu"],
    [3, "Stay the Falling Sand"], [3, "Tank"], [3, "TLC"], [3, "Troll the Pious"], [4, "Airborne Momentum"],
    [4, "Copycat"], [4, "Discipline Channeling"], [4, "Half-Living Conductor"], [4, "Hollow Leg"], [4, "Juice Box"],
    [4, "Red State"], [4, "Short Circuit"], [4, "Toxic Personality"], [4, "Vitae MSG"], [5, "Awaken the Sleeper"],
    [5, "Beast Mode"], [5, "Da Bomb"], [5, "Flowering Amaranth"], [5, "Moment of Clarity"], [5, "Saturn's Flux"],
  ],
};

export interface Power {
  name: string;
  level: number;
  /** Another Discipline that the power needs. */
  needs?: { discipline: DisciplineName; dots: number };
}

export function powersOf(discipline: string): Power[] {
  const known = Object.entries(POWERS).find(([name]) => name.toLowerCase() === discipline.trim().toLowerCase());
  return (known?.[1] ?? []).map(([level, name, needs]) => ({
    name,
    level,
    ...(needs && { needs: { discipline: needs[0], dots: needs[1] } }),
  }));
}

/**
 * A sheet keeps powers as text, one on each line. This splits it into the listed ones and everything else,
 * such as rituals, homebrew and text from older sheets.
 */
export function readPowers(discipline: string, text: string): { picked: Power[]; other: string } {
  const listed = powersOf(discipline);
  const picked: Power[] = [];
  const other: string[] = [];
  for (const line of text.split("\n")) {
    const power = listed.find((entry) => entry.name.toLowerCase() === line.trim().toLowerCase());
    if (power && !picked.includes(power)) picked.push(power);
    else other.push(line);
  }
  return { picked, other: other.join("\n") };
}

export const writePowers = (picked: readonly Power[], other: string): string =>
  [...picked.map((power) => power.name), ...(other ? [other] : [])].join("\n");

/** Each dot gives one power of its level or lower, so at most `dots - level + 1` powers are of a level or higher. */
export const fitsDots = (picked: readonly Power[], dots: number): boolean =>
  picked.every(({ level }) => picked.filter((power) => power.level >= level).length <= dots - level + 1);

/** Drops the highest powers until the rest fit, for when dots go down. */
export function keepFitting(picked: readonly Power[], dots: number): Power[] {
  const kept: Power[] = [];
  for (const power of [...picked].sort((a, b) => a.level - b.level)) {
    if (fitsDots([...kept, power], dots)) kept.push(power);
  }
  return picked.filter((power) => kept.includes(power));
}
