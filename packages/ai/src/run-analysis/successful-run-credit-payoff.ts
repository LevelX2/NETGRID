import type { AiDecisionInput } from "@netgrid/shared";
import { knownCentralAccessCreditAlternativeFacts } from "../known-central-access-payoff";

/** The existing central-access valuation and credit conversion use the same
 * scale (8 value per credit). A known agenda or useful visible root access is
 * retained; opaque central cards are valued only by public knowledge. */
export function runnerPrefersSuccessfulRunCredits(
  input: AiDecisionInput,
  serverId: string,
  amount: number,
): boolean {
  if (serverId !== "hq" && serverId !== "rd") return false;
  const payoff = knownCentralAccessCreditAlternativeFacts(input, serverId);
  if (payoff.hasKnownAccessPayoff) return false;
  return 8 * amount > payoff.netAccessValue;
}
