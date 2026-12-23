import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  isRunId,
  type AiDecisionInput,
  type LegalAction,
  isChoiceSourceOf,
  isBoundChoiceSource,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

function facts(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (
    input.side !== "corp" ||
    !isChoiceSourceOf(choice?.source, "classic.indiscriminate_response_team")
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const runId = view.run?.runId;
  const server = view.servers.find((s) => s.id === view.run?.attackedServerId);
  const card = view.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === choice.sourceCardInstanceId);
  const followup =
    card?.definitionId !== undefined &&
    planningCardByDefinitionId(
      card.definitionId,
    )?.engine.successfulRunFollowups?.some(
      (f) =>
        f.kind ===
        "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count",
    );
  if (
    !action ||
    !server ||
    !isRunId(runId) ||
    !card?.known ||
    !card.rezzed ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    !followup ||
    choice.kind !== "select_option" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.choiceId !==
      `classic_indiscriminate_response_team_${view.stateVersion}` ||
    !isBoundChoiceSource(
      choice.source,
      "classic.indiscriminate_response_team",
      { sourceCardId: card.instanceId, runId, stateVersion: view.stateVersion },
    ) ||
    choice.options.length !== 2 ||
    !["decline", "shuffle_grip"].every((id) =>
      choice.options.some(
        (o) => o.id === id && o.value === id && o.selectable !== false,
      ),
    )
  )
    throw Error("corp_successful_run_grip_shuffle_binding_invalid");
  return { choice, action, runId, server, card };
}

/** A recent side-authorized exact hand look can justify disrupting an observed
 * Runner preparation, but it does not make the random redraw predictable.
 * Restrict to the immediately preceding observation, allowing the rule's
 * opening transition only. A second shuffle will not reuse the older look. */
function hasCurrentKnownPreparation(input: AiDecisionInput): boolean {
  const view = input.playerView;
  if (view.opponent.handCount <= 0 || view.opponent.deckCount <= 0)
    return false;
  const events = [...(input.eventTail ?? [])].reverse();
  const opening = events.find((e) => e.stateVersionAfter === view.stateVersion);
  // A prior IRT apply belongs to the same transition as the next offered
  // copy. Never reuse the Grip observation across that transition.
  if (
    !opening ||
    opening.publicPayload.actor !== "runner" ||
    opening.publicPayload.hiddenZoneAction !==
      "classic_indiscriminate_response_team_choice"
  )
    return false;
  const look = events.find(
    (e) => e.stateVersionAfter === opening.stateVersionBefore,
  );
  const p = look?.publicPayload;
  const ids = p?.knownRunnerGripDefinitionIds;
  return (
    !!p &&
    p.actor === "corp" &&
    p.hiddenZoneAction === "p3_33_private_look" &&
    p.privateLookZone === "runner_grip" &&
    Array.isArray(ids) &&
    ids.length === view.opponent.handCount &&
    ids.some((id) => {
      if (typeof id !== "number") return false;
      const card = planningCardByDefinitionId(id);
      // A witnessed Program or Prep is an immediately useful kind of held
      // option. Do not rank random hands or infer unknown Runner cards.
      return (
        card?.side === "runner" &&
        (card.engine.icebreakerAbilities?.length ||
          card.engine.runnerEventLongtail) !== undefined
      );
    })
  );
}

export function corpSuccessfulRunGripShuffleSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_successful_run_grip_shuffle_action_missing");
  const use = hasCurrentKnownPreparation(input);
  return {
    kind: "generic",
    defenseId: `successful-run-grip-shuffle:${f.choice.choiceId}`,
    serverId: f.server.id,
    phase: "resolve_successful_run_grip_shuffle",
    sourceDefinitionIds: [f.card.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: use
      ? "corp_disrupts_current_observed_grip"
      : "corp_no_proved_grip_disruption",
    choiceResolution: {
      kind: "successful_run_grip_shuffle",
      choiceSource: f.choice.source,
      choiceId: f.choice.choiceId,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.card.instanceId,
      runId: f.runId,
      selectedOptionId: use ? "shuffle_grip" : "decline",
    },
  };
}

export function selectedCorpSuccessfulRunGripShuffle(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = state?.signals?.find(
    (s) =>
      s.phase === "resolve_successful_run_grip_shuffle" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const r = signal?.choiceResolution;
  if (
    !f ||
    f.action.actionId !== action.actionId ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    signal?.serverId !== f.server.id ||
    r?.kind !== "successful_run_grip_shuffle" ||
    r.choiceSource !== f.choice.source ||
    r.choiceId !== f.choice.choiceId ||
    r.sourceStateVersion !== input.playerView.stateVersion ||
    r.sourceCardId !== f.card.instanceId ||
    r.runId !== f.runId ||
    !f.choice.options.some(
      (o) => o.id === r.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the Defense executor's exact current run, source and Grip-shuffle choice.",
    );
  return [r.selectedOptionId];
}
