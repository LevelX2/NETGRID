import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardFortRunWindowImplementation } from "@netgrid/cards/engine";
import {
  RUNNER_RUN_START_EXPOSURE_SOURCE,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type RunnerRunStartExposureChoice,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { hiddenVisibleCardId } from "../view/hidden-card-slot";
import {
  canPayMaintenanceEntryCost,
  isInstalledRunnerCard,
  payMaintenanceEntryCost,
} from "../state/maintenance-state";
import { spendCredits } from "../state/economy-mutation";

type ExposureRule = Extract<
  CardFortRunWindowImplementation,
  { kind: "expose_unrezzed_ice_at_run_start" }
>;
type Source = NonNullable<
  NonNullable<GameState["run"]>["runStartExposure"]
>["remaining"][number];
type ExposeTarget = (
  state: GameState,
  action: LegalAction,
  sourceId: string,
  definitionId: number,
  targetId: string,
) => void;

function ruleFor(
  state: GameState,
  source: Source,
  paid = false,
): ExposureRule | undefined {
  const instance = state.cardInstances[source.sourceCardId];
  if (
    !instance ||
    instance.definitionId !== source.sourceDefinitionId ||
    instance.owner !== "runner" ||
    instance.controller !== "runner" ||
    !instance.rezzed ||
    !isInstalledRunnerCard(state, source.sourceCardId) ||
    (!paid && instance.maintenance)
  )
    return undefined;
  return engineCardByDefinitionId(
    instance.definitionId,
  )?.engine.fortRunWindows?.find(
    (rule): rule is ExposureRule =>
      rule.kind === "expose_unrezzed_ice_at_run_start" &&
      canonicalCapabilityId(instance.definitionId, rule.capabilityKey) ===
        source.capabilityId,
  );
}

export function captureRunnerRunStartExposure(state: GameState): void {
  const run = state.run;
  if (!run) throw Error("run_start_exposure_run_missing");
  const remaining: Source[] = [];
  for (const sourceCardId of Object.keys(state.cardInstances).sort()) {
    const instance = state.cardInstances[sourceCardId]!;
    if (
      !isInstalledRunnerCard(state, sourceCardId) ||
      instance.owner !== "runner" ||
      instance.controller !== "runner" ||
      instance.maintenance ||
      !instance.rezzed
    )
      continue;
    for (const rule of engineCardByDefinitionId(instance.definitionId)?.engine
      .fortRunWindows ?? [])
      if (rule.kind === "expose_unrezzed_ice_at_run_start")
        remaining.push({
          sourceCardId,
          sourceDefinitionId: instance.definitionId,
          capabilityId: canonicalCapabilityId(
            instance.definitionId,
            rule.capabilityKey,
          ),
        });
  }
  if (remaining.length)
    run.runStartExposure = { stage: "awaiting_start_effects", remaining };
}

function targets(state: GameState): string[] {
  const run = state.run;
  const server =
    run && state.corp.servers.find((s) => s.id === run.attackedServerId);
  if (!server) throw Error("run_start_exposure_fort_missing");
  return server.ice.filter((id) => {
    const ice = state.cardInstances[id];
    return (
      ice?.owner === "corp" &&
      ice.controller === "corp" &&
      !ice.rezzed &&
      ice.zone.side === "corp" &&
      ice.zone.zone === "serverIce" &&
      ice.zone.serverId === server.id
    );
  });
}

/** Each paid target enters the existing single-card Expose/prevention/review owner.
 * That owner may suspend; the run resumes only after its actual choice closes. */
export function advanceRunnerRunStartExposure(
  state: GameState,
  action: LegalAction | undefined,
  expose: ExposeTarget | undefined,
): boolean {
  const run = state.run,
    sequence = run?.runStartExposure;
  if (!run || !sequence) return false;
  if (state.pendingChoice) return true;
  sequence.stage = "optional_exposure";
  if (!action || !expose)
    throw Error("run_start_exposure_runtime_owner_missing");
  if (sequence.paid) {
    const source = sequence.remaining[0];
    if (
      !source ||
      !ruleFor(state, source, true) ||
      source.sourceCardId !== sequence.paid.sourceCardId
    )
      throw Error("run_start_exposure_paid_source_drift");
    const target = sequence.paid.targets.shift();
    if (target !== undefined) {
      if (!targets(state).includes(target))
        throw Error("run_start_exposure_paid_target_drift");
      expose(
        state,
        action,
        source.sourceCardId,
        source.sourceDefinitionId,
        target,
      );
      if (!state.pendingChoice)
        throw Error("run_start_exposure_review_missing");
      return true;
    }
    delete sequence.paid;
    sequence.remaining.shift();
  }
  while (sequence.remaining.length) {
    const source = sequence.remaining[0]!,
      rule = ruleFor(state, source);
    if (
      !rule ||
      !canPayMaintenanceEntryCost(state, source.sourceCardId) ||
      state.runner.credits < rule.costs[0].amount ||
      targets(state).length < rule.min
    ) {
      sequence.remaining.shift();
      continue;
    }
    const server = state.corp.servers.find(
      (s) => s.id === run.attackedServerId,
    )!;
    state.activeSide = "runner";
    state.pendingChoice = {
      choiceId: `runner_run_start_expose_${run.runId}_${state.stateVersion + 1}`,
      source: RUNNER_RUN_START_EXPOSURE_SOURCE,
      sourceCardInstanceId: source.sourceCardId,
      sourceCardDefinitionId: source.sourceDefinitionId,
      side: "runner",
      kind: "select_cards",
      visibility: "hidden_info_barrier",
      stateVersion: state.stateVersion + 1,
      presentationKey: "run_start_exposure",
      runnerRunStartExposure: {
        schemaVersion: 1,
        runId: run.runId,
        stateVersion: state.stateVersion + 1,
        sourceCardInstanceId: source.sourceCardId,
        sourceDefinitionId: source.sourceDefinitionId,
        sourceAbilityId: source.capabilityId,
        serverId: server.id,
        creditCost: rule.costs[0].amount,
        minTargets: rule.min,
        maxTargets: Math.min(rule.max, targets(state).length),
      },
      prompt: `${rule.min}–${Math.min(rule.max, targets(state).length)} ungerezzte ICE exposen (${rule.costs[0].amount} Credit(s) und Quellenwartung), oder verzichten`,
      minSelections: 0,
      maxSelections: Math.min(rule.max, targets(state).length),
      options: targets(state).map((id) => ({
        id: `ice_${hiddenVisibleCardId(state, id)}`,
        value: id,
        label: `${server.label} ICE ${server.ice.indexOf(id) + 1}`,
        metadata: {
          targetServerId: server.id,
          targetIcePosition: server.ice.indexOf(id),
          creditCost: rule.costs[0].amount,
        },
      })),
    } satisfies RunnerRunStartExposureChoice;
    action.payload = {
      ...action.payload,
      hiddenZoneBarrier: true,
      runStartExposeChoice: true,
      runStartExposeChoiceSourceDefinitionId: source.sourceDefinitionId,
      runStartExposeCapabilityId: source.capabilityId,
      runStartExposeCreditCost: rule.costs[0].amount,
      runStartExposeMinTargets: rule.min,
      runStartExposeMaxTargets: Math.min(rule.max, targets(state).length),
      serverId: run.attackedServerId,
    };
    return true;
  }
  delete run.runStartExposure;
  return false;
}

export function resolveRunnerRunStartExposureChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const run = state.run,
    sequence = run?.runStartExposure,
    choice = state.pendingChoice,
    source = sequence?.remaining[0],
    rule = source && ruleFor(state, source);
  if (
    !run ||
    !sequence ||
    sequence.stage !== "optional_exposure" ||
    sequence.paid ||
    !source ||
    !rule ||
    !choice ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    action.type !== "resolve_choice" ||
    choice.source !== RUNNER_RUN_START_EXPOSURE_SOURCE ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== source.sourceCardId ||
    choice.sourceCardDefinitionId !== source.sourceDefinitionId ||
    choice.runnerRunStartExposure?.schemaVersion !== 1 ||
    choice.runnerRunStartExposure.sourceCardInstanceId !==
      source.sourceCardId ||
    choice.runnerRunStartExposure.sourceDefinitionId !==
      source.sourceDefinitionId ||
    choice.runnerRunStartExposure.serverId !== run.attackedServerId ||
    choice.runnerRunStartExposure.sourceAbilityId !== source.capabilityId ||
    choice.runnerRunStartExposure.creditCost !== rule.costs[0].amount ||
    choice.runnerRunStartExposure.minTargets !== rule.min ||
    choice.runnerRunStartExposure.maxTargets !==
      Math.min(rule.max, targets(state).length) ||
    choice.runnerRunStartExposure.runId !== run.runId ||
    choice.runnerRunStartExposure.stateVersion !== state.stateVersion ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    run.approachedIceId ||
    run.encounteredIceId
  )
    throw Error("run_start_exposure_choice_binding_invalid");
  const ids = selectedChoiceIds(player.selectedChoices);
  const selected = ids.map(
    (id) => choice.options.find((o) => o.id === id)?.value,
  );
  if (
    new Set(ids).size !== ids.length ||
    ids.length > rule.max ||
    selected.some(
      (id) => typeof id !== "string" || !targets(state).includes(id),
    )
  )
    throw Error("run_start_exposure_target_binding_invalid");
  if (selected.length) {
    if (
      !canPayMaintenanceEntryCost(state, source.sourceCardId) ||
      state.runner.credits < rule.costs[0].amount
    )
      throw Error("run_start_exposure_cost_not_payable");
    // All targets and the complete cost are checked before either payment.
    spendCredits(state, "runner", rule.costs[0].amount);
    payMaintenanceEntryCost(state, source.sourceCardId);
    sequence.paid = {
      sourceCardId: source.sourceCardId,
      sourceDefinitionId: source.sourceDefinitionId,
      targets: selected as string[],
    };
  } else sequence.remaining.shift();
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    serverId: run.attackedServerId,
    runStartExposePaid: selected.length > 0,
    runStartExposeSourceDefinitionId: source.sourceDefinitionId,
    runStartExposeCreditsPaid: selected.length > 0 ? rule.costs[0].amount : 0,
    selectedCount: selected.length,
    sourceCardId: source.sourceCardId,
    sourceDefinitionId: source.sourceDefinitionId,
  };
}
