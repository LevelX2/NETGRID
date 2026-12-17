import { engineCardByDefinitionId, parseCanonicalCapabilityId } from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ResolvedGameEffect,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { faceupRunnerControlledProgramIds } from "./runner-program-targets";
import { publicCounterMutation } from "./public-counter-mutations";
import { cardCounter, setCardCounter } from "../game/state/turn-flags-counters";
import { rollDeterministicDie } from "../game/state/draw-random";
import { openEventModificationWindow } from "../game/damage/prevention-window";
import {
  createRunnerInstalledTrashImminentEvent,
  resolveRunnerInstalledTrashImminentEvent,
} from "../game/damage/damage-event-resolution";
import type { buildLegalAction } from "../game/turn/action-builders";

const REMOVAL_CREDITS = 5;

export function mutatePublicMurphyCounter(
  state: GameState,
  target: CardInstanceId,
  delta: 1 | -1,
  cause: CardDefinition,
  action: LegalAction,
): ResolvedGameEffect {
  if (!faceupRunnerControlledProgramIds(state).includes(target))
    throw Error("murphy_program_counter_target_invalid");
  const targetDefinitionId = state.cardInstances[target]!.definitionId;
  const before = cardCounter(state, target, "murphy");
  const after = before + delta;
  setCardCounter(state, target, "murphy", after);
  return {
    effectId: `${action.actionId}:murphy_counter:${target}`,
    kind: "counter_change",
    reason: delta > 0 ? "murphy_program_counter_assigned" : "murphy_program_counter_removed",
    side: action.side,
    visibility: "public",
    sourceDefinitionId: cause.id,
    sourceTitle: cause.title,
    cardDefinitionId: targetDefinitionId,
    cardTitle: CARD_DEFINITIONS_BY_ID[targetDefinitionId]!.title,
    targetCardDefinitionId: targetDefinitionId,
    counterType: "murphy",
    amount: 1,
    remainingCounters: after,
    ...(delta > 0 ? { addedCounterAmount: 1 } : { removedCounterAmount: 1, paidCredits: REMOVAL_CREDITS }),
    counterMutation: publicCounterMutation({
      operation: delta > 0 ? "add" : "remove",
      counterType: "murphy",
      scope: { kind: "public_card", side: "runner", cardInstanceId: target },
      before,
      after,
    }),
  };
}

export function murphyCounterRemovalActions(
  state: GameState,
  action: typeof buildLegalAction,
): LegalAction[] {
  if (state.runner.clicks < 1 || state.runner.credits < REMOVAL_CREDITS)
    return [];
  return faceupRunnerControlledProgramIds(state).flatMap((target) => {
    const before = cardCounter(state, target, "murphy");
    if (before < 1) return [];
    const definitionId = state.cardInstances[target]!.definitionId;
    return [
      action(
        state, "runner", "trigger_ability",
        `Murphy-Marker von ${CARD_DEFINITIONS_BY_ID[definitionId]!.title} entfernen`,
        target,
        [{ clicks: 1, credits: REMOVAL_CREDITS }],
        {
          cardId: target,
          sourceDefinitionId: definitionId,
          runnerAbility: "remove_program_murphy_counter",
          counterType: "murphy",
          removeCounterAmount: 1,
          counterRemoveCreditCost: REMOVAL_CREDITS,
          murphyCounterCount: before,
        },
      ),
    ];
  });
}

export function resolveMurphyCounterRemoval(
  state: GameState,
  action: LegalAction,
  spendClick: () => void,
  spendCredits: (amount: number) => void,
): void {
  const target = action.source;
  if (state.activeSide !== "runner" || state.timingPoint !== "runner_action.main" ||
      action.side !== "runner" || state.run || state.pendingChoice ||
      state.runner.clicks < 1 || state.runner.credits < REMOVAL_CREDITS ||
      action.payload?.cardId !== target ||
      !faceupRunnerControlledProgramIds(state).includes(target) ||
      cardCounter(state, target, "murphy") !== action.payload.murphyCounterCount ||
      cardCounter(state, target, "murphy") < 1)
    throw Error("murphy_program_counter_removal_unbound");
  spendClick();
  spendCredits(REMOVAL_CREDITS);
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    mutatePublicMurphyCounter(state, target, -1,
      CARD_DEFINITIONS_BY_ID[state.cardInstances[target]!.definitionId]!, action),
  ];
}

type MurphyCheck = NonNullable<GameState["pendingMurphyProgramChecks"]>[number];

export function capturePotentialMurphyProgramPayment(
  state: GameState,
  action: LegalAction,
): MurphyCheck | undefined {
  if (action.side !== "runner" ||
      !["trigger_ability", "activated_card_ability", "pump_breaker", "break_subroutine"].includes(action.type) ||
      action.payload?.runnerAbility === "remove_program_murphy_counter" ||
      action.payload?.runnerAbility === "remove_icebreaker_rip_counter")
    return;
  const programId = action.abilityRef?.sourceCardInstanceId ?? action.source;
  if (!programId || !faceupRunnerControlledProgramIds(state).includes(programId))
    return;
  const markerCount = cardCounter(state, programId, "murphy");
  if (markerCount < 1) return;
  const programDefinitionId = state.cardInstances[programId]!.definitionId;
  const costQuoted = action.costs.some((cost) =>
    (cost.clicks ?? 0) > 0 || (cost.credits ?? 0) > 0 ||
    !!cost.trashInstalledCardId || !!cost.returnProgramToGripCardId ||
    !!cost.maintenanceSourceCardId || !!cost.derezCardId,
  );
  const capability = action.abilityRef && "sourceAbilityId" in action.abilityRef
    ? parseCanonicalCapabilityId(action.abilityRef.sourceAbilityId).capabilityKey
    : undefined;
  const installedAbility = capability === undefined ? undefined :
    engineCardByDefinitionId(programDefinitionId)?.engine.abilities?.find(
      (ability) => ability.kind === "activated" && ability.capabilityKey === capability,
    );
  const descriptor = installedAbility?.costs;
  const additionalCost = descriptor && typeof descriptor === "object" &&
    "kind" in descriptor &&
    (descriptor.additionalClicks > 0 ||
      (descriptor.additionalUnpreventableNetDamage ?? 0) > 0 ||
      Boolean(descriptor.additionalInstalledCardTrash));
  if (!costQuoted && !(Array.isArray(descriptor) && descriptor.length > 0) && !additionalCost)
    return;
  return { programId, programDefinitionId, markerCount, paidAtStateVersion: state.stateVersion };
}

export function recordCompletedMurphyProgramPayment(
  state: GameState,
  action: LegalAction,
  payment: MurphyCheck | undefined,
) {
  if (!payment || state.runnerCostPenaltySupportWindow?.originalActionId === action.actionId)
    return;
  (state.pendingMurphyProgramChecks ??= []).push(payment);
}

export function resumePaidMurphyProgramChecks(state: GameState, action: LegalAction) {
  if (state.pendingChoice || state.eventModificationWindow || state.imminentEvent || state.replacementWindow)
    return;
  const queue = state.pendingMurphyProgramChecks;
  if (!queue) return;
  while (!state.winner && queue[0]) {
    const current = queue.shift()!;
    const title = CARD_DEFINITIONS_BY_ID[current.programDefinitionId]!.title;
    const dice = Array.from({ length: current.markerCount }, (_, index) =>
      rollDeterministicDie(state, [
        RandomPurposeCode.MurphyProgramDie,
        current.programId,
        current.paidAtStateVersion,
        index,
      ]),
    );
    const hit = dice.some((die) => die >= 5);
    // A paid ability still resolves. Do not chase an already returned program into Grip.
    const stillInstalled =
      state.cardInstances[current.programId]?.definitionId === current.programDefinitionId &&
      faceupRunnerControlledProgramIds(state).includes(current.programId);
    let possibleTrash = false;
    let preventionOpened = false;
    if (hit && stillInstalled) {
      possibleTrash = true;
      const event = createRunnerInstalledTrashImminentEvent(
        state, [current.programId], `murphy_program_marker:${current.programDefinitionId}`,
      );
      preventionOpened = openEventModificationWindow(state, event, action);
      if (!preventionOpened)
        possibleTrash = resolveRunnerInstalledTrashImminentEvent(state, event, action, []).trashedCount > 0;
    }
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `murphy_program_die:${current.programId}:${current.paidAtStateVersion}`,
        kind: "counter_change",
        reason: "murphy_program_paid_ability_roll",
        side: "runner",
        visibility: "public",
        cardDefinitionId: current.programDefinitionId,
        cardTitle: title,
        targetCardDefinitionId: current.programDefinitionId,
        amount: current.markerCount,
        counterType: "murphy",
        dieSize: 6,
        dieRolls: dice.join(","),
        randomPurpose: RandomPurposeCode.MurphyProgramDie,
        randomCounterAfter: state.randomCounter,
        randomEffectOutcome: !hit ? "safe" : !stillInstalled ? "source_left" :
          preventionOpened ? "prevention_open" : possibleTrash ? "trashed" : "not_trashed",
      },
    ];
    if (preventionOpened) {
      if (!queue.length) delete state.pendingMurphyProgramChecks;
      return;
    }
  }
  delete state.pendingMurphyProgramChecks;
}
