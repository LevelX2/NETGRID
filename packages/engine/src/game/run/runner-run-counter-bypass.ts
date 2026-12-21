import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
  RUNNER_RUN_COUNTER_BYPASS_APPROACH,
} from "@netgrid/shared";
export {
  RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
  RUNNER_RUN_COUNTER_BYPASS_APPROACH,
};
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { selectedChoiceIds } from "../choices/choice-validation";
import { publicServerLabel } from "../view/server-view";

export function isRunnerRunCounterBypassChoice(source?: string): boolean {
  return (
    source === RUNNER_RUN_COUNTER_BYPASS_ALLOCATE ||
    source === RUNNER_RUN_COUNTER_BYPASS_APPROACH
  );
}

function remainingUses(state: GameState): number {
  return (
    state.run?.runnerRunCounterBypass?.budgets.reduce(
      (sum, item) => sum + item.remaining,
      0,
    ) ?? 0
  );
}

function sourceRule(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !instance ||
    instance.controller !== "runner" ||
    !instance.faceup ||
    instance.maintenance ||
    !state.runner.rig.programs.includes(id)
  )
    return;
  const rule = engineCardByDefinitionId(instance.definitionId)?.engine.runnerRunCounterBypass;
  if (rule) return { instance, rule };
}

/** Offer each installed source once, after run-start redirection and before the first approach. */
export function openRunnerRunCounterBypassAllocation(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  if (!run) throw Error("RUN_COUNTER_BYPASS_RUN_MISSING");
  if (isRunnerRunCounterBypassChoice(state.pendingChoice?.source)) return true;
  const previous = run.runnerRunCounterBypass;
  for (const id of [...state.runner.rig.programs].sort()) {
    if (previous?.decisions.includes(id)) continue;
    const source = sourceRule(state, id);
    if (!source || run.attackedServerId === source.rule.excludedFort) continue;
    const counters = source.instance.counters?.[source.rule.counterType] ?? 0;
    const max = Math.floor(counters / source.rule.countersPerBypass);
    if (max <= 0) continue;
    if (!action) throw Error("RUN_COUNTER_BYPASS_ALLOCATION_ACTION_MISSING");
    const { definitionId } = source.instance;
    const capability = canonicalCapabilityId(
      definitionId,
      source.rule.capabilityKey,
    );
    const server = state.corp.servers.find(
      (s) => s.id === run.attackedServerId,
    );
    if (!server) throw Error("RUN_COUNTER_BYPASS_FORT_MISSING");
    state.activeSide = "runner";
    state.pendingChoice = {
      source: RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
      presentationKey: "run_counter_bypass_allocate",
      choiceId: `run_counter_bypass_allocate:${run.runId}:${state.stateVersion + 1}`,
      stateVersion: state.stateVersion + 1,
      sourceCardInstanceId: id,
      sourceCardDefinitionId: definitionId,
      runnerRunCounterBypass: {
        runId: run.runId,
        sourceId: id,
        stage: "allocate",
      },
      side: "runner",
      kind: "select_option",
      visibility: "public",
      prompt: "Virusmarker für dieses Umgehen ausgeben?",
      minSelections: 1,
      maxSelections: 1,
      options: Array.from({ length: max + 1 }, (_, count) => ({
        id: `spend_${count}`,
        value: count,
        label:
          count === 0
            ? "Keine Marker ausgeben"
            : `${count * source.rule.countersPerBypass} Virusmarker ausgeben`,
        metadata: {
          targetServerId: server.id,
          amount: count * source.rule.countersPerBypass,
          runCounterBypassUsesRemaining: remainingUses(state),
        },
      })),
    };
    action.payload = {
      ...action.payload,
      runCounterBypassAllocationOpened: true,
      runCounterBypassSourceDefinitionId: definitionId,
      runCounterBypassCapabilityId: capability,
      serverId: server.id,
    };
    return true;
  }
  return false;
}

/** Approaching an ICE is an explicit choice, before discovering unrezzed contents. */
export function openRunCounterBypassApproach(
  state: GameState,
  targetId: CardInstanceId,
  action?: LegalAction,
): boolean {
  const run = state.run;
  const budget = run?.runnerRunCounterBypass?.budgets.find(
    (entry) => entry.remaining > 0,
  );
  if (!budget || !run) return false;
  const target = state.cardInstances[targetId];
  const server = state.corp.servers.find((s) => s.id === run.attackedServerId);
  if (
    !target ||
    !server ||
    !server.ice.includes(targetId) ||
    run.approachedIceId !== targetId
  )
    throw Error("RUN_COUNTER_BYPASS_TARGET_DRIFT");
  if (!action) throw Error("RUN_COUNTER_BYPASS_APPROACH_ACTION_MISSING");
  const position = server.ice.indexOf(targetId);
  state.activeSide = "runner";
  state.pendingChoice = {
    source: RUNNER_RUN_COUNTER_BYPASS_APPROACH,
    presentationKey: "run_counter_bypass_approach",
    choiceId: `run_counter_bypass_approach:${run.runId}:${state.stateVersion + 1}`,
    stateVersion: state.stateVersion + 1,
    sourceCardInstanceId: budget.sourceId,
    sourceCardDefinitionId: budget.sourceDefinitionId,
    runnerRunCounterBypass: {
      runId: run.runId,
      sourceId: budget.sourceId,
      stage: "approach",
      targetId,
    },
    side: "runner",
    kind: "select_option",
    visibility: "public",
    prompt: "Das gerade angeflogene ICE umgehen?",
    minSelections: 1,
    maxSelections: 1,
    options: [
      { id: "normal", label: "Normal fortsetzen", value: false },
      {
        id: "bypass",
        label: "Dieses ICE umgehen",
        value: true,
        metadata: {
          targetServerId: server.id,
          targetIcePosition: position,
          runCounterBypassUsesRemaining: remainingUses(state),
        },
      },
    ],
  };
  action.payload = {
    ...action.payload,
    runCounterBypassApproachOpened: true,
    runCounterBypassSourceDefinitionId: budget.sourceDefinitionId,
    serverId: server.id,
    targetIcePosition: position,
  };
  return true;
}

export function resolveRunnerRunCounterBypassChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
):
  | { stage: "allocate" }
  | { stage: "approach"; targetId: CardInstanceId; bypass: boolean } {
  const choice = state.pendingChoice,
    receipt = choice?.runnerRunCounterBypass;
  const run = state.run;
  if (
    !choice ||
    !receipt ||
    !run ||
    receipt.runId !== run.runId ||
    choice.side !== "runner" ||
    playerAction.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    playerAction.clientKnownStateVersion !== state.stateVersion ||
    playerAction.selectedChoices?.choiceId !== choice.choiceId
  )
    throw Error("RUN_COUNTER_BYPASS_CHOICE_BINDING_INVALID");
  const ids = selectedChoiceIds(playerAction.selectedChoices);
  const selected = choice.options.find((item) => item.id === ids[0]);
  if (ids.length !== 1 || !selected || selected.selectable === false)
    throw Error("RUN_COUNTER_BYPASS_OPTION_INVALID");
  const { sourceId } = receipt;
  if (receipt.stage === "allocate") {
    const source = sourceRule(state, sourceId);
    const count = selected.value;
    if (
      !source ||
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      run.attackedServerId === source.rule.excludedFort ||
      run.runnerRunCounterBypass?.decisions.includes(sourceId)
    )
      throw Error("RUN_COUNTER_BYPASS_SOURCE_BINDING_INVALID");
    const { counterType, countersPerBypass } = source.rule;
    const before = source.instance.counters?.[counterType] ?? 0;
    const after = before - count * countersPerBypass;
    if (
      !Number.isSafeInteger(before) ||
      !Number.isSafeInteger(after) ||
      after < 0 ||
      selected.id !== `spend_${count}`
    )
      throw Error("RUN_COUNTER_BYPASS_MARKER_PAYMENT_INVALID");
    const budget = (run.runnerRunCounterBypass ??= {
      decisions: [],
      budgets: [],
    });
    budget.decisions.push(sourceId);
    if (count > 0) {
      source.instance.counters = {
        ...source.instance.counters,
        [counterType]: after,
      };
      budget.budgets.push({
        sourceId,
        sourceDefinitionId: source.instance.definitionId,
        remaining: count,
      });
      const definition = CARD_DEFINITIONS_BY_ID[source.instance.definitionId]!;
      (action.resolvedEffects ??= []).push({
        effectId: `run-counter-bypass-reserve:${run.runId}:${sourceId}`,
        kind: "counter_change",
        reason: "card_resolver",
        visibility: "public",
        side: "runner",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        cardDefinitionId: definition.id,
        cardTitle: definition.title,
        counterType,
        remainingCounters: after,
        counterMutation: publicCounterMutation({
          operation: "remove",
          counterType,
          before,
          after,
          scope: {
            kind: "public_card",
            cardInstanceId: sourceId,
            side: "runner",
          },
        }),
      });
    }
    delete state.pendingChoice;
    return { stage: "allocate" };
  }

  const targetId = receipt.targetId,
    budget = run.runnerRunCounterBypass?.budgets.find(
      (item) => item.remaining > 0,
    );
  const server = state.corp.servers.find((s) => s.id === run.attackedServerId);
  const target = targetId ? state.cardInstances[targetId] : undefined;
  if (
    !targetId ||
    !target ||
    !server ||
    !server.ice.includes(targetId) ||
    run.phase !== "approach_ice" ||
    run.approachedIceId !== targetId ||
    budget?.sourceId !== sourceId ||
    typeof selected.value !== "boolean" ||
    selected.id !== (selected.value ? "bypass" : "normal")
  )
    throw Error("RUN_COUNTER_BYPASS_APPROACH_BINDING_INVALID");
  if (selected.value) {
    budget.remaining -= 1;
    run.bypassedCurrentIce = true;
    delete run.encounteredIceId;
    run.brokenSubroutineIndexes = [];
    run.resolvedSubroutineIndexes = [];
    const definition = CARD_DEFINITIONS_BY_ID[budget.sourceDefinitionId]!;
    const label = publicServerLabel(state, server.id);
    (action.resolvedEffects ??= []).push({
      effectId: `run-counter-bypass-spend:${run.runId}:${state.stateVersion}:${sourceId}`,
      kind: "bypass_ice",
      visibility: "public",
      side: "runner",
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      serverId: server.id,
      ...(label ? { serverLabel: label } : {}),
      icePosition: server.ice.indexOf(targetId) + 1,
      ...(target.rezzed || target.faceup
        ? { targetCardDefinitionId: target.definitionId }
        : {}),
    });
  }
  delete state.pendingChoice;
  return { stage: "approach", targetId, bypass: selected.value };
}
