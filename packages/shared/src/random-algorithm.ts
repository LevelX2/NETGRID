import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";

export const MATCH_RANDOM_ALGORITHM = "hmac-sha256-v1" as const;
export type MatchRandomAlgorithm = typeof MATCH_RANDOM_ALGORITHM;

/** A pure, synchronous keyed fraction. Only the engine supplies the draw context. */
export function keyedRandomFraction(seed: string, context: string): number {
  const digest = keyedDigest(seed, context);
  // The first 53 bits form an exactly representable fraction in [0, 1).
  const words = new DataView(
    digest.buffer,
    digest.byteOffset,
    digest.byteLength,
  );
  const bits = words.getUint32(0) * 2 ** 21 + (words.getUint32(4) >>> 11);
  return bits / 2 ** 53;
}

/** Derives match-bound names from the secret seed. This is no game randomness
 * and advances no counter. */
export function matchKeyedDigest(seed: string, context: string): string {
  return bytesToHex(keyedDigest(seed, context));
}

function keyedDigest(seed: string, context: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/.test(seed))
    throw new Error("invalid_match_random_source");
  return hmac(sha256, hexToBytes(seed), utf8ToBytes(context));
}
