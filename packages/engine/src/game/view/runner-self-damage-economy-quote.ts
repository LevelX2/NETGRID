import type {
  GameState,
  LegalAction,
  Side,
  RunnerDamageFundingResponse,
  RunnerSelfDamageEconomyQuote,
  RunnerSelfDamageEconomyOutcome,
} from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { selectedOnPlayBinding } from "../../ability-engine/on-play-ability-selection";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { projectLegalActionTransitionForQuote } from "../action-quote-projection";
import { knownAccessDamageOutcomes } from "./known-access-damage-outcomes";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { eventModificationStageCandidates } from "../damage/prevention-window";

export function visibleRunnerSelfDamageEconomyQuote(
  state: GameState,
  action: LegalAction,
  legalActions: (state: GameState, side: Side) => LegalAction[],
): RunnerSelfDamageEconomyQuote | undefined {
  if (
    action.side !== "runner" ||
    action.type !== "play_event" ||
    state.run ||
    state.pendingChoice
  )
    return;
  const card = state.cardInstances[action.source];
  if (!card) return;
  const sourceDefinitionId = card.definitionId;
  const definition = CARD_DEFINITIONS_BY_ID[sourceDefinitionId]!;
  const binding = selectedOnPlayBinding(definition, action);
  const effects = binding?.ability.effects,
    damage = effects?.[0];
  if (
    !binding ||
    damage?.kind !== "damage" ||
    damage.recipient !== "runner" ||
    effects!.length < 2 ||
    effects!
      .slice(1)
      .some(
        (e) =>
          e.kind !== "gain_credits" ||
          e.recipient !== "controller" ||
          e.condition !== undefined,
      )
  )
    return;
  const scope = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: card.definitionId,
    capabilityId: canonicalCapabilityId(
      card.definitionId,
      binding.capabilityKey,
    ),
    damageAmount: damage.amount,
  };
  const outcomes: RunnerSelfDamageEconomyOutcome[] = [];
  let visits = 0,
    reason:
      | Extract<RunnerSelfDamageEconomyQuote, { complete: false }>["reason"]
      | undefined;
  function execute(
    before: GameState,
    responses: RunnerDamageFundingResponse[],
  ) {
    const first = projectLegalActionTransitionForQuote(before, action);
    let next = first.state;
    const sourceGain = (a: LegalAction) =>
      (a.resolvedEffects ?? []).reduce(
        (n, e) =>
          n +
          (e.kind === "gain_credits" &&
          e.side === "runner" &&
          e.sourceDefinitionId === sourceDefinitionId
            ? Number(e.amount)
            : 0),
        0,
      );
    let gain = sourceGain(first.action);
    for (const response of responses) {
      const choice = next.pendingChoice,
        window = next.eventModificationWindow;
      if (choice?.source !== "v120.event_modification.prevent" || !window)
        return;
      const option = choice.options.find((o) => {
        if (!response.sourceCardInstanceId) return o.id === "pass";
        const candidate = eventModificationStageCandidates(window).find(
          (c) =>
            o.id === c.candidateId ||
            o.id === `${c.candidateId}__prevent_amount_${o.metadata?.amount}`,
        );
        return (
          candidate?.sourceRef.instanceId === response.sourceCardInstanceId &&
          o.metadata?.amount === response.amount
        );
      });
      const select = legalActions(next, "runner").find(
        (a) => a.type === "resolve_choice",
      );
      if (!option || !select) return;
      const result = projectLegalActionTransitionForQuote(next, select, {
        choiceId: choice.choiceId,
        selectedOptionIds: [option.id],
      });
      next = result.state;
      gain += sourceGain(result.action);
    }
    return { state: next, gain };
  }
  function visit(responses: RunnerDamageFundingResponse[]) {
    if (reason) return;
    if (++visits > 128) {
      reason = "projection_budget_exhausted";
      return;
    }
    const executed = execute(state, responses);
    if (!executed) {
      reason = "response_required";
      return;
    }
    const sampled = executed.state;
    const choice = sampled.pendingChoice,
      window = sampled.eventModificationWindow;
    if (choice?.source === "v120.event_modification.prevent" && window) {
      for (const option of choice.options.filter(
        (o) => o.selectable !== false,
      )) {
        if (option.id === "pass") {
          visit([...responses, { amount: 0 }]);
          continue;
        }
        const candidate = eventModificationStageCandidates(window).find(
          (c) =>
            option.id === c.candidateId ||
            option.id ===
              `${c.candidateId}__prevent_amount_${option.metadata?.amount}`,
        );
        const source = candidate?.sourceRef.instanceId,
          amount = option.metadata?.amount;
        if (!source || typeof amount !== "number") {
          reason = "response_required";
          return;
        }
        visit([...responses, { sourceCardInstanceId: source, amount }]);
      }
      return;
    }
    if (
      sampled.pendingChoice ||
      sampled.pendingFirstDamageRewards ||
      sampled.eventModificationWindow ||
      sampled.replacementWindow ||
      JSON.stringify(sampled.runner.stack) !==
        JSON.stringify(state.runner.stack) ||
      JSON.stringify(sampled.corp.rd) !== JSON.stringify(state.corp.rd) ||
      JSON.stringify(sampled.corp.hq) !== JSON.stringify(state.corp.hq)
    ) {
      reason = "response_required";
      return;
    }
    const branches =
      sampled.randomCounter === state.randomCounter
        ? [sampled]
        : knownAccessDamageOutcomes(
            state,
            sampled,
            (s) => execute(s, responses)?.state,
            [action.source],
          );
    if (!branches) {
      reason = "projection_budget_exhausted";
      return;
    }
    const boards = branches.map((s) =>
      visibleRunnerRunContinuationBoard({
        ...s,
        stateVersion: state.stateVersion,
      }),
    );
    if (
      branches.some(
        (s) =>
          s.runner.grip.length !== sampled.runner.grip.length ||
          s.runner.credits !== sampled.runner.credits ||
          s.winner !== sampled.winner,
      ) ||
      boards.some((b) => JSON.stringify(b) !== JSON.stringify(boards[0]))
    ) {
      reason = "nonuniform_resource_outcomes";
      return;
    }
    const rawGain = executed.gain;
    outcomes.push({
      responses,
      flatline: sampled.winner === "corp",
      handAfter: sampled.runner.grip.length,
      creditsAfter: sampled.runner.credits,
      creditCost: state.runner.credits + rawGain - sampled.runner.credits,
      creditGain: rawGain,
      damage: Math.max(
        0,
        state.runner.grip.length - 1 - sampled.runner.grip.length,
      ),
      after: boards[0]!,
    });
  }
  visit([]);
  return reason
    ? { ...scope, complete: false, reason }
    : { ...scope, complete: true, outcomes };
}
