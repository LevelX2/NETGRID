import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";
import { corpCurrentRunAgendaExposure } from "./corp-server-protection-reserve";

function currentInterception(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
) {
  const view = input.playerView;
  const run = view.run;
  const sourceParts = choice.source.split(":");
  const [, sourceId, breakerId, iceId, trigger] = sourceParts;
  const source = view.servers
    .find((s) => s.id === run?.attackedServerId)
    ?.root.find((c) => c.known && c.instanceId === sourceId && !c.rezzed);
  const breaker = view.opponent.rig?.find(
    (c) =>
      c.known &&
      c.instanceId === breakerId &&
      c.type === "program" &&
      c.subtypes?.some((value) => value.toLowerCase() === "worm"),
  );
  const offered = choice.options.filter((o) => o.selectable !== false);
  const decline = offered.find(
    (o) => o.id === "decline" && o.value === "decline",
  );
  const react = offered.find(
    (o) => o.id === "rez_trash_worm" && o.value === "rez_trash_worm",
  );
  const q = react?.corpAardvarkInterceptionQuote;
  if (
    input.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "private_to_side" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice) !== action ||
    sourceParts.length !== 7 ||
    sourceParts[0] !== "v199.aardvark" ||
    (trigger !== "pump_breaker" && trigger !== "break_subroutine") ||
    offered.length !== 2 ||
    !decline ||
    !q ||
    run?.phase !== "encounter_ice" ||
    run.encounteredIce?.instanceId !== iceId ||
    !source?.definitionId ||
    (source.type !== "upgrade" && source.type !== "asset") ||
    !planningCardByDefinitionId(
      source.definitionId,
    )?.engine.fortRunWindows?.some(
      (effect) => effect.kind === "aardvark_worm_lock_and_reaction",
    ) ||
    !breaker?.definitionId ||
    q.choiceId !== choice.choiceId ||
    q.actionId !== action.actionId ||
    q.stateVersion !== view.stateVersion ||
    q.runId !== run.runId ||
    q.serverId !== run.attackedServerId ||
    q.sourceId !== source.instanceId ||
    q.sourceDefinitionId !== source.definitionId ||
    q.iceId !== iceId ||
    q.breakerId !== breaker.instanceId ||
    q.breakerDefinitionId !== breaker.definitionId ||
    !Number.isSafeInteger(q.rezCredits) ||
    q.rezCredits < 0 ||
    (q.payableWithCredits && q.rezCredits > view.own.credits)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind Aardvark's native price, selected option, Worm and exact current encounter.",
    );
  return q;
}

export function corpAardvarkInterceptionSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || !choice?.source.startsWith("v199.aardvark:"))
    return [];
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) return [];
  const q = currentInterception(input, action, choice);
  if (
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Admit the current Aardvark offer through its Corp Defense route.",
    );
  const view = input.playerView;
  const exposure = corpCurrentRunAgendaExposure(input, q.serverId);
  const matchPoint = view.agendaPointsToWin - view.opponent.agendaPoints;
  const terminal =
    !!exposure && matchPoint > 0 && exposure.maximumPoints >= matchPoint;
  // A native immediate stop-break interruption is valuable when an agenda is
  // exposed and the nonterminal price leaves funds, or when it costs no cash.
  // This is a conservative reserve policy, not a forecast of the remainder.
  const rez =
    q.payableWithCredits &&
    q.interruptsStopBreak &&
    (q.rezCredits === 0 ||
      terminal ||
      ((exposure?.maximumPoints ?? 0) > 0 && view.own.credits > q.rezCredits));
  return [
    {
      kind: "generic",
      defenseId: `aardvark-interception:${choice.choiceId}`,
      serverId: q.serverId,
      phase: "resolve_aardvark_interception",
      sourceDefinitionIds: [q.sourceDefinitionId],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: rez
        ? "corp_aardvark_interrupts_current_end_run_break"
        : "corp_aardvark_declines_to_preserve_reserve",
      choiceResolution: {
        kind: "aardvark_interception",
        choiceId: q.choiceId,
        sourceStateVersion: q.stateVersion,
        runId: q.runId,
        sourceId: q.sourceId,
        breakerId: q.breakerId,
        iceId: q.iceId,
        rezCredits: q.rezCredits,
        selectedOptionId: rez ? "rez_trash_worm" : "decline",
      },
    },
  ];
}

export function boundCorpAardvarkInterceptionOption(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  const q = currentInterception(input, action, choice);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | { kind: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signals =
    moduleState?.kind === "defense"
      ? moduleState.signals?.filter(
          (s) =>
            s.kind === "generic" &&
            s.phase === "resolve_aardvark_interception" &&
            s.actionIds?.length === 1 &&
            s.actionIds[0] === action.actionId &&
            s.serverId === q.serverId &&
            s.sourceDefinitionIds?.length === 1 &&
            s.sourceDefinitionIds[0] === q.sourceDefinitionId,
        )
      : undefined;
  const binding =
    signals?.length === 1 ? signals[0]?.choiceResolution : undefined;
  if (
    portfolio?.stateVersion !== q.stateVersion ||
    binding?.kind !== "aardvark_interception" ||
    binding.choiceId !== q.choiceId ||
    binding.sourceStateVersion !== q.stateVersion ||
    binding.runId !== q.runId ||
    binding.sourceId !== q.sourceId ||
    binding.breakerId !== q.breakerId ||
    binding.iceId !== q.iceId ||
    binding.rezCredits !== q.rezCredits ||
    !(
      binding.selectedOptionId === "decline" ||
      (binding.selectedOptionId === "rez_trash_worm" &&
        q.payableWithCredits &&
        q.interruptsStopBreak)
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the bound Corp Defense Aardvark option.",
    );
  return [binding.selectedOptionId];
}
