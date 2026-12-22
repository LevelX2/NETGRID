import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

const AI_VARIATION_PURPOSE = "netgrid.ai-variation-key.v1";

/** The planner needs a stable value per match, never the seed: the seed
 * reproduces every shuffle and draw. This derivation cannot be reversed and
 * is bound to its own purpose, apart from all Engine draws. */
export function aiVariationKey(seed: string): string {
  if (!seed) throw new Error("ai_variation_seed_missing");
  return bytesToHex(
    hmac(sha256, utf8ToBytes(seed), utf8ToBytes(AI_VARIATION_PURPOSE)),
  );
}
