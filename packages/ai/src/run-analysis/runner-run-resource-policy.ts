import type { RunnerPrerunReserveQuote } from "./runner-run-target-types";

export type RunnerRunResourcePolicy = "preserve_runway" | "terminal_contest";

/** Interprets the run owner's current purpose and public deadline quote.
 * This is a resource contract, not an admission or a second run chooser.
 * Persisted quotes must first be revalidated against the current deadline.
 */
export function runnerRunResourcePolicy(
  reserve:
    | Pick<RunnerPrerunReserveQuote, "purpose" | "riskTolerance">
    | undefined,
): RunnerRunResourcePolicy {
  return reserve?.purpose === "contest" &&
    reserve.riskTolerance === "terminal_remote_last_chance"
    ? "terminal_contest"
    : "preserve_runway";
}
