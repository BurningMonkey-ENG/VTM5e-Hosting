import type { PlayerLeft } from "@/db/characters";

/** Tells the Storyteller why a character has no player. */
export const PLAYER_LEFT: Record<PlayerLeft, string> = {
  taken_back: "The player took this character back to draft.",
  character: "The player deleted this character.",
  account: "The player deleted their account.",
};
