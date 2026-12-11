const COUNTERS_PER_EFFECT = 2;

/** Pox and Fait Accompli apply one unit of their respective effect per pair. */
export function fortVirusCounterEffectCount(amount: number): number {
  return Math.floor(Math.max(0, amount) / COUNTERS_PER_EFFECT);
}

export function activeFortVirusCounterCount(amount: number): number {
  return fortVirusCounterEffectCount(amount) * COUNTERS_PER_EFFECT;
}
