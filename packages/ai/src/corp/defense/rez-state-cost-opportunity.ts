import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentCorpRezStateCostFacts } from "../../actions/corp-rez-state-cost-facts";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { corpRedirectServerExposure } from "./server-exposure";

/** Defense values the currently lost protection, without asserting a future
 * opponent run. The separate payment owner retains all financial authority. */
export function corpRezStateCostOpportunity(
  input: AiDecisionInput,
  action: LegalAction,
): { exposureLoss: number } | undefined {
  const q = currentCorpRezStateCostFacts(input, action);
  if (!q?.complete) return;
  const target = input.playerView.servers.find((s) =>
    s.ice.some((c) => c.instanceId === q.targetIceInstanceId),
  );
  if (!target) throw Error("corp_rez_state_cost_target_missing");
  let exposureLoss = 0;
  for (const after of q.servers) {
    if (after.id === target.id) continue;
    const before = input.playerView.servers.find((s) => s.id === after.id)!;
    const value = corpRedirectServerExposure(input, before.id, undefined, []);
    if (value <= 0) continue;
    const assess = (
      ice: typeof after.ice,
      root: typeof after.root,
      rig: typeof q.runnerRig,
    ) =>
      assessCorpScoreProtection({
        serverIce: ice,
        serverRoot: root,
        runnerRig: rig,
        runnerCredits: input.playerView.opponent.credits,
        runnerPreparationCreditClicks: 0,
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
    const a = assess(
        before.ice,
        before.root,
        input.playerView.opponent.rig ?? [],
      ),
      b = assess(after.ice, after.root, q.runnerRig);
    if (a.knowledge !== "known" || b.knowledge !== "known") return;
    const probability = (p: typeof a.runnerAccessSuccessProbability) =>
      p.numerator / p.denominator;
    exposureLoss +=
      value *
      (probability(b.runnerAccessSuccessProbability) -
        probability(a.runnerAccessSuccessProbability));
  }
  return { exposureLoss };
}
