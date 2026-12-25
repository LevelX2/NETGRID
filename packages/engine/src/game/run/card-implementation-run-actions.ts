import { paidRdMaintenanceSearchActions } from "../corp/scored-agenda/paid-rd-maintenance-search";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import type { CardImplementationDefinition } from "../../card-implementations/types";
import { buildLegalAction } from "../turn/action-builders";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  canUseRunnerStrengthBoost,
  eligibleStrengthBoostTarget,
  strengthBoostTargetSurvivesCost,
} from "./runner-strength-boost";

export type RunCardImplementationActionHost = {
  state: GameState;
  cards: {
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance | undefined;
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    runnerInstalledCardIds: () => CardInstanceId[];
    cardImplementationForDefinitionId?: (
      definitionId: CardDefinitionId,
    ) =>
      | Pick<CardImplementationDefinition, "runnerRunStrengthBoost">
      | undefined;
  };
  actions?: {
    buildLegalAction: (
      type: LegalAction["type"],
      label: string,
      source: LegalAction["source"],
      costs?: LegalAction["costs"],
      payload?: LegalAction["payload"],
    ) => LegalAction;
  };
  runtime: {
    pushActivatedActionsForTiming: (
      actions: LegalAction[],
      side: Side,
      sourceCardId: CardInstanceId,
      definition: CardDefinition,
      timing:
        | ActivatedCardAbilityImplementation["timing"]
        | readonly ActivatedCardAbilityImplementation["timing"][],
    ) => void;
  };
};

export type RunCardImplementationActionBuildResult = {
  handled: boolean;
  legalActions: LegalAction[];
};

export function buildRunnerDuringRunCardImplementationActions(
  host: RunCardImplementationActionHost,
): RunCardImplementationActionBuildResult {
  if (!host.state.run || host.state.activeSide !== "runner")
    return { handled: true, legalActions: [] };
  const legalActions: LegalAction[] = [];
  for (const cardId of host.cards.runnerInstalledCardIds().slice().sort()) {
    const definition = host.cards.definitionFor(cardId);
    host.runtime.pushActivatedActionsForTiming(
      legalActions,
      "runner",
      cardId,
      definition,
      ["during_run", "runner_paid"],
    );
    const boost = host.cards.cardImplementationForDefinitionId?.(
      definition.id,
    )?.runnerRunStrengthBoost;
    if (!boost || !canUseRunnerStrengthBoost(host.state, cardId, boost))
      continue;
    const canonical = engineCardByDefinitionId(definition.id)?.engine
      .runnerRunStrengthBoost;
    if (!canonical)
      throw Error("runner_strength_boost_canonical_binding_missing");
    const capabilityId = canonicalCapabilityId(
      definition.id,
      canonical.capabilityKey,
    );
    for (const targetCardId of host.state.runner.rig.programs.slice().sort()) {
      if (!eligibleStrengthBoostTarget(host.state, targetCardId)) continue;
      if (
        !strengthBoostTargetSurvivesCost(
          host.state,
          targetCardId,
          cardId,
          boost,
        )
      )
        continue;
      const targetDefinition = host.cards.definitionFor(targetCardId);
      for (const mode of boost.dieAlternative
        ? (["safe", "die"] as const)
        : (["safe"] as const)) {
        legalActions.push(
          buildLegalAction(
            host.state,
            "runner",
            "trigger_ability",
            `${targetDefinition.title}: ${mode === "safe" ? `+${boost.amount}` : "W6"} Stärke`,
            cardId,
            boost.cost.trashSelf ? [{ trashInstalledCardId: cardId }] : [],
            {
              cardId,
              sourceCardDefinitionId: definition.id,
              sourceDefinitionId: definition.id,
              targetCardId,
              targetCardDefinitionId: targetDefinition.id,
              runnerAbility: "boost_icebreaker_for_run",
              decision: mode,
              strengthBoostMode: mode,
              ...(boost.cost.tap
                ? { cardImplementationTapSourceCost: true }
                : {}),
              ...(boost.cost.trashSelf
                ? { cardImplementationTrashSourceCost: true }
                : {}),
              strengthBoostAmount: boost.amount,
              strengthBoostDuration: boost.duration,
              ...(boost.dieAlternative
                ? {
                    strengthBoostDieThreshold:
                      boost.dieAlternative.successAtLeast,
                    strengthBoostDieAmount: boost.dieAlternative.amount,
                  }
                : {}),
              cardImplementationCapabilityBindingKind:
                "card_spec_capability_key",
              cardImplementationAbilityKey: canonical.capabilityKey,
              cardImplementationAbilityId: capabilityId,
            },
            {
              abilityRef: {
                sourceCardInstanceId: cardId,
                sourceAbilityId: capabilityId,
              },
              executionParameters: { decision: mode, targetCardId },
            },
          ),
        );
      }
    }
  }
  return { handled: true, legalActions };
}

export function buildRunnerCostPenaltySupportCardImplementationActions(
  host: RunCardImplementationActionHost,
): RunCardImplementationActionBuildResult {
  if (!host.state.runnerCostPenaltySupportWindow)
    return { handled: true, legalActions: [] };
  const legalActions: LegalAction[] = [];
  for (const cardId of host.cards.runnerInstalledCardIds().slice().sort()) {
    host.runtime.pushActivatedActionsForTiming(
      legalActions,
      "runner",
      cardId,
      host.cards.definitionFor(cardId),
      "runner_cost_penalty_support",
    );
  }
  return {
    handled: true,
    legalActions: removeDominatedTrashingPaymentSupportActions(legalActions),
  };
}

function removeDominatedTrashingPaymentSupportActions(
  actions: readonly LegalAction[],
): LegalAction[] {
  const bestNetBySource = new Map<string, number>();
  for (const action of actions) {
    if (action.payload?.cardImplementationTrashSourceCost !== true) continue;
    const source = String(action.payload?.cardId ?? action.source);
    const net = paymentSupportNetCredits(action);
    bestNetBySource.set(
      source,
      Math.max(bestNetBySource.get(source) ?? 0, net),
    );
  }
  return actions.filter((action) => {
    if (action.payload?.cardImplementationTrashSourceCost !== true) return true;
    const source = String(action.payload?.cardId ?? action.source);
    return (
      paymentSupportNetCredits(action) >= (bestNetBySource.get(source) ?? 0)
    );
  });
}

function paymentSupportNetCredits(action: LegalAction): number {
  const creditCost = action.costs.reduce(
    (sum, cost) => sum + Math.max(0, Math.floor(cost.credits ?? 0)),
    0,
  );
  const creditGain = Math.max(
    0,
    Math.floor(Number(action.payload?.gainCreditsAmount ?? 0)),
  );
  return creditGain - creditCost;
}

export function buildRunnerAccessStartCardImplementationActions(
  host: RunCardImplementationActionHost,
): RunCardImplementationActionBuildResult {
  const serverId = host.state.run?.hiddenRunnerResourceAccessStartServerId;
  if (!serverId) return { handled: true, legalActions: [] };
  const legalActions: LegalAction[] = [];
  for (const cardId of host.cards.runnerInstalledCardIds().slice().sort()) {
    host.runtime.pushActivatedActionsForTiming(
      legalActions,
      "runner",
      cardId,
      host.cards.definitionFor(cardId),
      "access_start",
    );
  }
  const publicReplacementSources = legalActions
    .filter(
      (action) =>
        action.payload?.privateLookReplacesAccess === true &&
        host.cards.cardInstanceFor(action.source as CardInstanceId)?.faceup ===
          true,
    )
    .map(
      (action) => host.cards.definitionFor(action.source as CardInstanceId).id,
    );
  if (!host.actions) throw new Error("Access-Start-Action-Builder fehlt.");
  legalActions.push(
    host.actions.buildLegalAction(
      "continue_run",
      "Access beginnen",
      "game_rule",
      [],
      {
        hiddenRunnerResourceAccessStartContinue: true,
        serverId,
        ...(publicReplacementSources.length
          ? {
              accessReplacementSourceDefinitionIds: [
                ...new Set(publicReplacementSources),
              ].join(","),
              accessReplacementDecision: "declined",
            }
          : {}),
      },
    ),
  );
  return { handled: true, legalActions };
}

export function buildCorpEncounterCardImplementationActions(
  host: RunCardImplementationActionHost,
): RunCardImplementationActionBuildResult {
  const run = host.state.run;
  if (
    host.state.timingPoint !== "run.encounter_ice" ||
    run?.phase !== "encounter_ice" ||
    !run.encounteredIceId ||
    run.corpEncounterPassStateVersion === host.state.stateVersion
  )
    return { handled: true, legalActions: [] };
  const instance = host.cards.cardInstanceFor(run.encounteredIceId);
  if (!instance?.rezzed || instance.controller !== "corp")
    return { handled: true, legalActions: [] };
  const legalActions: LegalAction[] = [];
  host.runtime.pushActivatedActionsForTiming(
    legalActions,
    "corp",
    run.encounteredIceId,
    host.cards.definitionFor(run.encounteredIceId),
    "corp_encounter",
  );
  for (const sourceId of rezzedCorpRootCardIds(host.state)) {
    host.runtime.pushActivatedActionsForTiming(
      legalActions,
      "corp",
      sourceId,
      host.cards.definitionFor(sourceId),
      "corp_encounter",
    );
  }
  if (legalActions.length > 0 || holdsEmptyWindows(host.state, "corp")) {
    legalActions.push(
      buildLegalAction(
        host.state,
        "corp",
        "continue_run",
        "Bezahlte Encounter-Fähigkeiten abschließen",
        "game_rule",
        [],
        { serverId: run.attackedServerId },
      ),
    );
  }
  return { handled: true, legalActions };
}

function rezzedCorpRootCardIds(state: GameState): CardInstanceId[] {
  return state.corp.servers
    .flatMap((server) => server.root)
    .filter((cardId): cardId is CardInstanceId => {
      const instance = state.cardInstances[cardId];
      return Boolean(instance?.rezzed && instance.controller === "corp");
    })
    .sort();
}

function scoredCorpAgendaIds(state: GameState): CardInstanceId[] {
  return state.corp.scoreArea
    .filter((cardId): cardId is CardInstanceId => {
      const instance = state.cardInstances[cardId];
      return Boolean(instance && instance.controller === "corp");
    })
    .sort();
}

export function buildCorpDuringRunCardImplementationActions(
  host: RunCardImplementationActionHost,
): RunCardImplementationActionBuildResult {
  if (!host.state.run) return { handled: true, legalActions: [] };
  const legalActions: LegalAction[] = [];
  for (const cardId of [
    ...rezzedCorpRootCardIds(host.state),
    ...scoredCorpAgendaIds(host.state),
  ]) {
    // The callers expose this list at the existing run rez windows (or probe
    // whether to open one). General paid effects also belong to those windows.
    // Encounter and trace action generation remain separate.
    host.runtime.pushActivatedActionsForTiming(
      legalActions,
      "corp",
      cardId,
      host.cards.definitionFor(cardId),
      ["corp_during_run", "corp_paid"],
    );
  }
  for (const id of scoredCorpAgendaIds(host.state))
    legalActions.push(...paidRdMaintenanceSearchActions(host.state, id));
  return { handled: true, legalActions };
}

export function buildCorpTraceCardImplementationActions(
  host: RunCardImplementationActionHost,
): RunCardImplementationActionBuildResult {
  if (!host.state.trace) return { handled: true, legalActions: [] };
  const legalActions: LegalAction[] = [];
  for (const cardId of rezzedCorpRootCardIds(host.state)) {
    host.runtime.pushActivatedActionsForTiming(
      legalActions,
      "corp",
      cardId,
      host.cards.definitionFor(cardId),
      "corp_trace_window",
    );
  }
  return { handled: true, legalActions };
}
import { holdsEmptyWindows } from "../window-hold";
