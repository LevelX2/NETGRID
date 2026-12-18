import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";

export const START_OVERLOAD_ADVANCE = "corp_start.overload_advance";
export type StartOverloadAdvanceBinding = {
  sourceId: string;
  choiceId: string;
  actionId: string;
  stateVersion: number;
  selectedOptionId: string;
};

function facts(input: AiDecisionInput) {
  const view = input.playerView,
    choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== START_OVERLOAD_ADVANCE)
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const sourceFort = view.servers.find((s) =>
    s.root.some((c) => c.instanceId === choice.sourceCardInstanceId),
  );
  const source = sourceFort?.root.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const rule =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine
          .uniqueDirectLongtail;
  if (
    !action ||
    !sourceFort ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    rule?.kind !== "corp_start_overload_advance" ||
    view.own.clicks < 1 ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some(
      (o) =>
        o.id === "decline" && o.value === "decline" && o.selectable !== false,
    )
  )
    throw Error("corp_start_overload_advance_ai_binding_invalid");
  const targets = choice.options.flatMap((option) => {
    if (option.id === "decline") return [];
    const server = view.servers.find((s) =>
      s.root.some((c) => c.instanceId === option.id),
    );
    const card = server?.root.find((c) => c.instanceId === option.id);
    if (
      !server ||
      !card?.known ||
      card.definitionId === undefined ||
      option.id !== option.value ||
      option.selectable === false
    )
      throw Error("corp_start_overload_advance_ai_target_invalid");
    return [{ option, server, card }];
  });
  return { view, choice, action, source, sourceFort, rule, targets };
}

export function startOverloadAdvanceScoreSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpScoreProjectSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_start_overload_advance_semantics_missing");
  const reserve = Math.max(
    currentCorpCreditObligation(input) ?? 0,
    corpFundedCentralProtectionReserve(input),
  );
  const free = f.view.own.credits - (f.view.own.installRezOnlyCredits ?? 0);
  const ranked = f.targets
    .flatMap((target) => {
      const { card, server } = target;
      if (
        card.type !== "agenda" ||
        card.agendaPoints === undefined ||
        card.advancementRequirement === undefined ||
        card.advancementCounters === undefined
      )
        return [];
      const missing = card.advancementRequirement - card.advancementCounters;
      const closes = missing > 0 && missing <= f.rule.advancement;
      const terminal =
        closes &&
        f.view.own.agendaPoints + card.agendaPoints >= f.view.agendaPointsToWin;
      // Do not pay a click and two credits merely to move one marker, unless it
      // wins the game. A narrow, funded closeout or efficient two-marker setup.
      if (
        !terminal &&
        (free - f.rule.creditCost < reserve ||
          missing < 2 ||
          (!closes && !server.ice.some((c) => c.rezzed && !c.maintenance)))
      )
        return [];
      return [
        {
          ...target,
          closes,
          terminal,
          points: card.agendaPoints,
          value:
            Number(terminal) * 10000 +
            Number(closes) * 1000 +
            card.agendaPoints * 10 -
            missing,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.value - a.value ||
        String(a.option.id).localeCompare(String(b.option.id)),
    );
  const target = ranked[0];
  return [
    {
      projectId: `start-overload-advance:${f.source.instanceId}`,
      ...(target
        ? {
            agendaDefinitionId: target.card.definitionId!,
            agendaInstanceId: target.card.instanceId,
          }
        : {}),
      agendaPoints: target?.points ?? 0,
      serverId: target?.server.id ?? f.sourceFort.id,
      actionIds: [f.action.actionId],
      routeSemanticActionTypes: ["choice.resolve"],
      phase: "convert_agenda",
      sameTurnCloseout: Boolean(target?.closes),
      terminalScore: Boolean(target?.terminal),
      deadlinePressure: true,
      feasible: true,
      evidenceCode: target
        ? "corp_start_overload_advance_funded_agenda"
        : "corp_start_overload_advance_decline",
      startOverloadAdvance: {
        sourceId: f.source.instanceId,
        actionId: f.action.actionId,
        choiceId: f.choice.choiceId,
        stateVersion: f.view.stateVersion,
        selectedOptionId: String(target?.option.id ?? "decline"),
      },
    },
  ];
}

export function selectedStartOverloadAdvance(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const owner = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.score_agenda" &&
      i.executionState === "executor",
  );
  const state = owner?.moduleState as
    | { kind?: string; signal?: CorpScoreProjectSignal }
    | undefined;
  const b = state?.signal?.startOverloadAdvance;
  if (
    !f ||
    !b ||
    state?.kind !== "score" ||
    portfolio?.stateVersion !== f.view.stateVersion ||
    b.stateVersion !== f.view.stateVersion ||
    b.choiceId !== f.choice.choiceId ||
    b.sourceId !== f.source.instanceId ||
    b.actionId !== action.actionId ||
    f.action.actionId !== action.actionId ||
    (b.selectedOptionId !== "decline" &&
      !f.targets.some((t) => t.option.id === b.selectedOptionId))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Keep the exact optional start placement with its Score executor.",
    );
  return [b.selectedOptionId];
}
