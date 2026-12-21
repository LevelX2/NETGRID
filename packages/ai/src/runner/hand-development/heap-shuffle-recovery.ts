import { isRemoteServerId } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { mergedPublicHistory } from "../../public-event-history";
import type { RunnerDevelopmentSignal } from "./development-types";

function boundAbility(input: AiDecisionInput, action: LegalAction) {
  if (
    action.type !== "activated_card_ability" ||
    action.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.abilityRef?.sourceCardInstanceId !== action.source
  )
    return;
  const source = input.playerView.own.rig?.find(
    (c) =>
      c.instanceId === action.source && c.known && c.faceup && !c.maintenance,
  );
  const card = source?.definitionId
    ? planningCardByDefinitionId(source.definitionId)
    : undefined;
  const ability = card?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.timing === "runner_main" &&
      a.effects.length === 1 &&
      canonicalCapabilityId(card.cardDefinitionId, a.capabilityKey) ===
        action.abilityRef?.sourceAbilityId,
  );
  return ability ? { source, ability } : undefined;
}

export function isRunnerPileShuffleAction(
  input: AiDecisionInput,
  action: LegalAction,
): boolean {
  if (
    action.payload?.cardImplementationEffectKind !== "shuffle_runner_pile" ||
    (action.payload?.runnerPileShuffleTarget !== "stack" &&
      action.payload?.runnerPileShuffleTarget !== "heap")
  )
    return false;
  const source = input.playerView.own.rig?.find(
    (card) => card.instanceId === action.source && card.known && card.faceup,
  );
  const card = source?.definitionId
    ? planningCardByDefinitionId(source.definitionId)
    : undefined;
  return (
    action.type === "activated_card_ability" &&
    action.side === "runner" &&
    actionMatchesCurrentDecision(input, action) &&
    action.abilityRef?.sourceCardInstanceId === action.source &&
    !!card?.engine.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        canonicalCapabilityId(card.cardDefinitionId, ability.capabilityKey) ===
          action.abilityRef?.sourceAbilityId &&
        ability.effects[0]?.kind === "shuffle_runner_pile" &&
        ability.effects[0].pile === action.payload?.runnerPileShuffleTarget,
    )
  );
}

function concept(
  card: VisibleCard,
  subtype: string,
  credits: number,
  memory: number,
): boolean {
  if (!card.known || card.type !== "program" || !card.definitionId)
    return false;
  const spec = planningCardByDefinitionId(card.definitionId)?.engine;
  const { installCost, memoryCost } = spec?.characteristics.numeric ?? {};
  if (
    typeof installCost !== "number" ||
    installCost > credits ||
    typeof memoryCost !== "number" ||
    memoryCost > memory
  )
    return false;
  return !!spec?.icebreakerAbilities?.some(
    (ability) =>
      ability.kind === "break_subroutine" &&
      ability.matches.kind === "ice_subtype" &&
      ability.matches.subtype === subtype,
  );
}

/** One bounded recovery attempt, based on a majority in the public discard
 * pile. Never price a future top card as guaranteed or assume what a hidden
 * draw would reveal. The newly surfaced card is evaluated again next action. */
export function runnerHeapShuffleRecoveryDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const view = input.playerView,
    { own } = view;
  if (
    input.side !== "runner" ||
    view.run ||
    view.timingPoint !== "runner_action.main" ||
    own.clicks < 3 ||
    own.heapOrArchives.length < 3 ||
    mergedPublicHistory(input).some(
      (e) =>
        e.turnSerial === view.turnSerial &&
        e.publicPayload.runnerPileShuffled === "heap",
    )
  )
    return [];
  const recovery = input.legalActions.find(
    (a) =>
      a.payload?.cardImplementationEffectKind === "move_top_trash_to_grip" &&
      boundAbility(input, a)?.ability.effects[0]?.kind ===
        "move_top_trash_to_grip",
  );
  if (!recovery) return [];
  const recoveryCredits = recovery.costs.reduce(
    (n, cost) => n + (cost.credits ?? 0),
    0,
  );
  const recoveryClicks = recovery.costs.reduce(
    (n, cost) => n + (cost.clicks ?? 0),
    0,
  );
  if (recoveryClicks !== 1 || own.credits < recoveryCredits) return [];
  const memory = (own.memoryLimit ?? 0) - (own.memoryUsed ?? 0);
  const rigOrGrip = [...(own.rig ?? []), ...own.gripOrHq];
  const need = view.servers
    .filter(
      (s) =>
        isRemoteServerId(s.id) &&
        s.root.some(
          (c) =>
            c.known &&
            c.type === "agenda" &&
            own.agendaPoints + (c.agendaPoints ?? 0) >= view.agendaPointsToWin,
        ),
    )
    .flatMap((s) =>
      s.ice.flatMap((ice) => {
        if (
          !ice.known ||
          !ice.rezzed ||
          !ice.effectiveRunQuote?.subroutines.some(
            (sub) => sub.type === "end_the_run",
          )
        )
          return [];
        return (ice.subtypes ?? [])
          .map((type) => type.toLowerCase().replace(/[ -]+/gu, "_"))
          .filter((type) => ["wall", "code_gate", "sentry"].includes(type))
          .map((subtype) => ({ fort: s.id, subtype }));
      }),
    )
    .find(({ subtype }) => {
      if (rigOrGrip.some((c) => concept(c, subtype, Infinity, Infinity)))
        return false;
      const useful = (c: VisibleCard) =>
        concept(c, subtype, own.credits - recoveryCredits, memory);
      if (useful(own.heapOrArchives.at(-1)!)) return false;
      return (
        own.heapOrArchives.slice(0, -1).filter(useful).length * 3 >=
        own.heapOrArchives.length * 2
      );
    });
  if (!need) return [];
  return candidates.flatMap((candidate) => {
    const action = input.legalActions.find(
      (a) =>
        a.actionId === candidate.actionId &&
        a.payload?.runnerPileShuffleTarget === "heap",
    );
    if (!action) return [];
    const binding = boundAbility(input, action);
    const effect = binding?.ability.effects[0];
    if (
      !binding?.source?.definitionId ||
      effect?.kind !== "shuffle_runner_pile" ||
      effect.pile !== "heap" ||
      action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0) !== 1 ||
      action.costs.some((c) => (c.credits ?? 0) !== 0)
    )
      return [];
    return [
      {
        developmentId: `heap-recovery-shuffle:${binding.source.instanceId}:${need.fort}`,
        targetKind: "capability",
        definitionId: binding.source.definitionId,
        phase: "execute",
        purposeCode: "improve_visible_heap_breaker_recovery",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: 1050,
        evidenceCode: `runner_visible_heap_majority_recovery_preparation:${need.fort}:${need.subtype}`,
      },
    ];
  });
}
