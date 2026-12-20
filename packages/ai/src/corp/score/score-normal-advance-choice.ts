import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { previousNormalAdvanceExecutor } from "../normal-advance-choice";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  normalAdvanceChoiceFacts,
  normalAdvanceChoiceCandidate,
  bindNormalAdvanceChoice,
} from "../normal-advance-choice";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { corpCardRoutePreservesScoreReserve } from "../defense/defense-discovery-support";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";

/** Score values the fixed current bonus against its progress and existing budgets. */
export function scoreNormalAdvanceChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  previous?: ResidentPlanPortfolio,
): CorpScoreProjectSignal[] {
  const f = normalAdvanceChoiceFacts(input);
  if (!f) return [];
  const agenda = f.target.type === "agenda";
  const transfer = f.canonical.engine.abilities?.some((a) =>
    a.effects.some((e) => e.kind === "move_advancement_counters"),
  );
  if (!agenda && !transfer) return [];
  const candidate = normalAdvanceChoiceCandidate(f, candidates);
  const counters = f.target.advancementCounters!;
  const requirement = f.target.advancementRequirement;
  if (agenda && (!Number.isSafeInteger(requirement) || requirement! < 0))
    throw Error("corp_normal_advance_agenda_progress_missing");
  let benefit = agenda
    ? Math.min(f.reward.amount, Math.max(0, requirement! - counters))
    : 0;
  const scored = f.canonical.engine.scoredAgenda;
  let extraPoints = 0;
  let existingExtraPoints = 0;
  if (
    agenda &&
    scored &&
    (scored.kind === "overadvance_bonus_agenda_points" ||
      scored.kind === "overadvance_start_of_corp_turn_credits" ||
      scored.kind === "overadvance_start_of_corp_turn_actions")
  ) {
    const group = scored.perExcessAdvancementCounters;
    if (!Number.isSafeInteger(group) || group <= 0)
      throw Error("corp_normal_advance_overadvance_contract_invalid");
    const before = Math.floor(Math.max(0, counters - requirement!) / group);
    const after = Math.floor(
      Math.max(0, counters + f.reward.amount - requirement!) / group,
    );
    benefit += after - before;
    if (scored.kind === "overadvance_bonus_agenda_points") {
      extraPoints = after;
      existingExtraPoints = before;
    }
  }
  if (transfer) {
    const quote = readCorpCounterBankPreparationQuote(
      input,
      f.target,
      "installed_root",
      f.server.id,
    );
    if (quote)
      benefit = Math.min(
        f.reward.amount,
        Math.max(
          0,
          ...input.playerView.servers
            .flatMap((s) => s.root)
            .flatMap((c) =>
              c.type === "agenda" &&
              c.known &&
              c.advancementRequirement !== undefined &&
              c.advancementCounters !== undefined
                ? [c.advancementRequirement - c.advancementCounters - counters]
                : [],
            ),
        ),
      );
  }
  const terminal =
    agenda &&
    (!scored || scored.kind === "overadvance_bonus_agenda_points") &&
    counters + f.reward.amount >= requirement! &&
    input.playerView.own.agendaPoints + f.target.agendaPoints! + extraPoints >=
      input.playerView.agendaPointsToWin;
  const alreadyTerminal =
    agenda &&
    (!scored || scored.kind === "overadvance_bonus_agenda_points") &&
    counters >= requirement! &&
    input.playerView.own.agendaPoints +
      f.target.agendaPoints! +
      existingExtraPoints >=
      input.playerView.agendaPointsToWin;
  const liquid =
    input.playerView.own.credits -
    (input.playerView.own.installRezOnlyCredits ?? 0);
  const after = liquid - f.reward.creditCost;
  const reserve = Math.max(
    currentCorpCreditObligation(input) ?? 0,
    corpFundedCentralProtectionReserve(input),
  );
  const preservesScore = corpCardRoutePreservesScoreReserve(
    input,
    candidate,
    f.server.id,
    scoreProjects.filter((s) => s.agendaInstanceId !== f.target.instanceId),
    "P3",
  ).preservesReserve;
  // A more expensive bonus can shorten a score, but must not displace
  // a cheaper completion still funded in the remaining actions.
  let cheaperBasicFinish = false;
  if (agenda && counters < requirement! && benefit <= requirement! - counters) {
    const quote = f.server.corpAdvancePlanQuote;
    if (
      !quote ||
      quote.stateVersion !== input.playerView.stateVersion ||
      quote.serverId !== f.server.id ||
      quote.rewards.length !== 0
    )
      throw Error("corp_normal_advance_remaining_basic_quote_invalid");
    const missing = requirement! - counters;
    if (
      missing <= input.playerView.own.clicks &&
      missing <= quote.basicCreditCosts.length
    ) {
      const basicCost = (count: number) =>
        quote.basicCreditCosts
          .slice(0, count)
          .reduce((sum, cost) => sum + cost, 0);
      const ordinary = basicCost(missing);
      cheaperBasicFinish =
        ordinary < f.reward.creditCost + basicCost(missing - benefit) &&
        ordinary + (terminal ? 0 : reserve) <= liquid;
    }
  }
  const pay =
    !cheaperBasicFinish &&
    f.pay.selectable !== false &&
    benefit > 0 &&
    !alreadyTerminal &&
    (!transfer ||
      (!f.target.maintenance &&
        f.pay.metadata?.targetRezQuoteComplete === true &&
        typeof f.pay.metadata.targetRezCredits === "number" &&
        after >= reserve + f.pay.metadata.targetRezCredits)) &&
    (terminal || (after >= reserve && preservesScore));
  const prior = previousNormalAdvanceExecutor(
    input,
    f,
    previous,
    "corp.score_agenda",
  );
  const binding = bindNormalAdvanceChoice(
    input,
    f,
    pay ? "pay" : "decline",
    prior,
  );
  return [
    {
      projectId: prior
        ? prior.dedupeKey
        : `normal-advance:${f.target.instanceId}`,
      agendaDefinitionId: f.target.definitionId!,
      agendaInstanceId: f.target.instanceId,
      agendaPoints: f.target.agendaPoints ?? 0,
      serverId: f.server.id,
      actionIds: [f.action.actionId],
      routeSemanticActionTypes: ["choice.resolve"],
      phase: "convert_agenda",
      sameTurnCloseout: pay && terminal,
      deadlinePressure: true,
      terminalScore: pay && terminal,
      feasible: true,
      evidenceCode: pay
        ? "corp_current_normal_advance_bonus"
        : "corp_current_normal_advance_decline_preserves_budget_or_has_no_marginal_value",
      normalAdvanceChoice: binding,
    },
  ];
}
