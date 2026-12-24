import { randomInt } from "node:crypto";

import type { D10 } from "./engine";

/** Server-side d10 from a cryptographically secure source. */
export const secureD10: D10 = () => randomInt(1, 11);
