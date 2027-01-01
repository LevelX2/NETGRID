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
          e.per !== undefined ||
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
  type Executed = { state: GameState; gain: number };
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
  function start(before: GameState): Executed {
    const first = projectLegalActionTransitionForQuote(before, action);
    return { state: first.state, gain: sourceGain(first.action) };
  }
  function responseOffer(parent: Executed): LegalAction | undefined {
    return legalActions(parent.state, "runner").find(
      (a) => a.type === "resolve_choice",
    );
  }
  function advance(
    parent: Executed,
    response: RunnerDamageFundingResponse,
    offer: () => LegalAction | undefined,
  ): Executed | undefined {
    const next = parent.state;
    const choice = next.pendingChoice,
      window = next.eventModificationWindow;
    if (choice?.source !== "v120.event_modification.prevent" || !window) return;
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
    const select = offer();
    if (!option || !select) return;
    // The native projection clones its parent and offer; siblings never
    // advance the same mutable state.
    const result = projectLegalActionTransitionForQuote(next, select, {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    });
    return {
      state: result.state,
      gain: parent.gain + sourceGain(result.action),
    };
  }
  function execute(
    before: GameState,
    responses: RunnerDamageFundingResponse[],
  ): Executed | undefined {
    // Every all-outcome branch starts fresh from its own input. No sampled
    // state, offer or random result is reused across those branches.
    let next = start(before);
    for (const response of responses) {
      const parent = next;
      const advanced = advance(parent, response, () => responseOffer(parent));
      if (!advanced) return;
      next = advanced;
    }
    return next;
  }
  function visit(
    responses: RunnerDamageFundingResponse[],
    project: () => Executed | undefined,
  ) {
    if (reason) return;
    if (++visits > 128) {
      reason = "projection_budget_exhausted";
      return;
    }
    const executed = project();
    if (!executed) {
      reason = "response_required";
      return;
    }
    const sampled = executed.state;
    const choice = sampled.pendingChoice,
      window = sampled.eventModificationWindow;
    if (choice?.source === "v120.event_modification.prevent" && window) {
      // Share a current legal offer only among immediate siblings of this
      // unchanged parent. A newly reached window binds a new offer.
      let bound = false;
      let currentOffer: LegalAction | undefined;
      const offer = () => {
        if (!bound) {
          currentOffer = responseOffer(executed);
          bound = true;
        }
        return currentOffer;
      };
      for (const option of choice.options.filter(
        (o) => o.selectable !== false,
      )) {
        if (option.id === "pass") {
          const response = { amount: 0 };
          visit([...responses, response], () =>
            advance(executed, response, offer),
          );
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
        const response = { sourceCardInstanceId: source, amount };
        visit([...responses, response], () =>
          advance(executed, response, offer),
        );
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
  visit([], () => start(state));
  return reason
    ? { ...scope, complete: false, reason }
    : { ...scope, complete: true, outcomes };
}
