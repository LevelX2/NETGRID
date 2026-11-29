import type { AiDecisionInput } from "@netgrid/shared";
import { evaluateKnownCentralAccessPayoff } from "../known-central-access-payoff";

/** The existing central-access valuation and credit conversion use the same
 * scale (8 value per credit). A known agenda or useful visible root access is
 * retained; opaque central cards are valued only by public knowledge. */
export function runnerPrefersSuccessfulRunCredits(
  input: AiDecisionInput,
  serverId: string,
  amount: number,
): boolean {
  if (serverId !== "hq" && serverId !== "rd") return false;
  const payoff = evaluateKnownCentralAccessPayoff(input, serverId);
  if (payoff.payoff === "agenda" || payoff.payoff === "trash_affordable")
    return false;
  const root =
    input.playerView.servers.find((s) => s.id === serverId)?.root ?? [];
  if (
    root.some(
      (c) =>
        c.known &&
        (c.type === "agenda" ||
          (typeof c.trashCost === "number" &&
            c.trashCost <= input.playerView.own.credits)),
    )
  )
    return false;
  return 8 * amount > Math.max(0, payoff.score - payoff.penalty);
}
