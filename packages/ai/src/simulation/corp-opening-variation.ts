import type { CorpTurnForecast } from "@netgrid/engine";
import {
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type AiDecision,
  type AiDecisionInput,
  type EngineRandomizedTurnPlanSelectionRequest,
} from "@netgrid/shared";
import { assessBoundCorpRunnerWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { isCorpOpeningTurnSerial } from "../runtime/corp-opening-rush";
import type { compareCorpStrategies } from "../plans/corp-strategy-choice";

type Comparison = ReturnType<typeof compareCorpStrategies>["receipt"];

// Private eligibility probe only. No vote in the comparison, no random
// draw, no persistence. The two ways of using the same ICE are distinct
// strategies only if one advances scoring and the other actually stops HQ.
export function assessOpeningVariation(
  input: AiDecisionInput,
  decision: AiDecision,
  choice: Comparison,
  forecast: CorpTurnForecast,
) {
  const view = input.playerView;
  const receipt = choice.competition;
  if (
    !input.matchId ||
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    view.own.clicks !== 1 ||
    !isCorpOpeningTurnSerial(view.turnSerial) ||
    input.actionNumber !== choice.index ||
    choice.version !== view.stateVersion ||
    forecast.version !== choice.version ||
    decision.selectionKind !== "direct" ||
    decision.selectedChoices ||
    !choice.independentComparison ||
    choice.block ||
    !receipt ||
    !("comparisonScope" in receipt) ||
    receipt.comparisonScope !== "completed_search" ||
    !receipt.rows ||
    !["change", "reference", "tie"].includes(receipt.reason) ||
    view.own.corpEndTurnCreditObligation?.creditsDue ||
    view.own.installRezOnlyCredits
  )
    return { reason: "not_free" as const };

  const rows = receipt.rows;
  const best = rows.find((row) => row.index === choice.selected);
  const head = choice.bindings[choice.selected];
  if (
    !best ||
    !head ||
    decision.actionId !== head.action ||
    rows.some((row) => row.total > best.total)
  )
    return { reason: "protected_choice" as const };

  function install(index: number) {
    const b = choice.bindings[index];
    const end = choice.options[index]?.outlook;
    if (
      !b ||
      b.root !== b.plan ||
      b.need ||
      b.priority === "P1" ||
      b.priority === "P2" ||
      !end ||
      end.limited ||
      end.stop !== "turn_complete" ||
      end.steps.length !== 1 ||
      end.after.clicks !== 0 ||
      end.after.agendas ||
      end.after.pressureHQ ||
      end.after.overload ||
      end.after.window !== "measured"
    )
      return;
    return input.legalActions.find(
      (a) =>
        a.actionId === b.action &&
        a.type === "install_card" &&
        a.payload?.placement === "ice" &&
        a.payload.serverId === b.site &&
        !a.targetRequirements.length &&
        !a.choiceRequirements?.length,
    );
  }

  // This first controlled probe has no exposed points at either endpoint.
  // Request the empty-HQ bill explicitly; the regular point quote can omit it.
  function protection(index: number, vacancy: string) {
    const step = forecast.start(choice.bindings[index]!.action);
    if (!step.known || step.terminal || !step.runnerWindow.complete) return;
    const risk = assessBoundCorpRunnerWindowRisk(
      input,
      step.runnerWindow,
      0,
      undefined,
      undefined,
      undefined,
      ["hq", vacancy],
    );
    if (
      risk.knowledge !== "known" ||
      risk.terminalAccessPossible ||
      risk.maximumAccessiblePoints !== 0 ||
      risk.conditionalPointExposure !== 0
    )
      return;
    const reach = (id: string) =>
      risk.servers.find((s) => s.serverId === id)?.accessProbability.numerator;
    const funds =
      step.runnerWindow.projectedView.own.credits - risk.jointRezCredits;
    if (reach("rd") !== 0 || reach(vacancy) !== 0 || funds < 0) return;
    return { hq: reach("hq"), funds, jointRez: risk.jointRezCredits };
  }

  const winner = install(best.index);
  if (!winner || (head.site !== "new_remote" && head.site !== "hq"))
    return { reason: "different_task" as const };
  const alternative = rows.filter(({ index }) => {
    const other = choice.bindings[index]!;
    return (
      other.site === (head.site === "hq" ? "new_remote" : "hq") &&
      install(index)?.source === winner.source
    );
  });
  // Another binding to the same action is not a second vote. An ambiguous
  // execution right is not resolved by the order of offers.
  if (
    new Set(alternative.map((p) => choice.bindings[p.index]!.line)).size !== 1
  )
    return { reason: "no_distinct_pair" as const };
  const second = alternative[0]!;
  const [outside, central] =
    head.site === "new_remote" ? [best, second] : [second, best];
  const fort = outside.fort;
  if (
    fort?.status !== "protected" ||
    !fort.added ||
    !fort.ice.includes(winner.source) ||
    !fort.option.use ||
    !fort.earlierScores ||
    fort.earlier <= 0 ||
    !fort.deadlines.some((d) => d.earlier)
  )
    return { reason: "no_earlier_score" as const };
  const difference = best.total - second.total;
  if (!(difference >= 0 && difference <= 1))
    return { reason: "outside_band" as const };
  const remote = protection(outside.index, fort.site);
  const hq = protection(central.index, "hq");
  if (
    !remote ||
    !hq ||
    !remote.hq ||
    hq.hq !== 0 ||
    remote.funds !== fort.funds ||
    hq.funds !== remote.funds
  )
    return { reason: "different_floor_or_no_stop" as const };

  const request: EngineRandomizedTurnPlanSelectionRequest = {
    schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
    matchId: input.matchId,
    side: "corp",
    stateVersion: view.stateVersion,
    timingPoint: view.timingPoint,
    opportunityKey: "maestro:opening:fort-or-hq:" + view.turnSerial,
    candidates: [outside, central].map(({ index }) => {
      const bound = choice.bindings[index]!;
      return {
        familyKey: index === outside.index ? "earlier_score" : "hq_stop",
        lineId: bound.line,
        actionId: bound.action,
        weight: difference > 0 && index === best.index ? 3 : 1,
      };
    }),
  };
  return {
    reason: "eligible" as const,
    request,
    difference,
    remote,
    hq,
    earlierScores: fort.earlierScores,
    remainingCards: fort.cards,
  };
}
