import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type {
  GameState,
  LegalAction,
  RunnerPostPassDerezBoard,
  RunnerPostPassDerezOutcome,
  RunnerPostPassDerezQuote,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { canPayMaintenanceEntryCost } from "../state/maintenance-state";
import {
  maxHandSize,
  runnerMemoryLimit,
} from "../../ability-engine/effective-values";
import { quotePublicServerAgendaStealCost } from "../../ability-engine/steal-cost-modifiers";
import {
  visibleCorpArchives,
  visibleCorpCard,
  visibleOwnCardForViewer,
  visibleFreeNetOrCoreDamagePreventionRemaining,
  counterDisplaysField,
  poxCounterDisplaysForServer,
  agendaCostCounterDisplaysForServer,
  purgeableRunnerVirusCounterDisplaysForServer,
  spyCounterDisplaysForServer,
} from "./card-view";
import { visibleRunnerTraceSupportQuote } from "./visible-runner-trace-support-quote";
import { visibleServerStatuses } from "./server-status-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import {
  applyContinuingPostPassDerezTransition,
  fullyBrokenPassedIceDerezOnlyImplementationForCard,
  resolveFullyBrokenPassedIceDerez,
  type EncounterSpecialWindowHost,
} from "../run/encounter-special-windows";

function board(state: GameState): RunnerPostPassDerezBoard {
  // Compose existing read-only fact owners. The full PlayerView facade also
  // derives offer-dependent Corp facts and must not enter quote generation.
  return {
    own: {
      credits: state.runner.credits,
      rig: [
        ...state.runner.rig.programs,
        ...state.runner.rig.hardware,
        ...state.runner.rig.resources,
      ].map((id) => visibleOwnCardForViewer(state, id, "runner")),
      memoryUsed: state.runner.memoryUsed,
      memoryLimit: runnerMemoryLimit(state),
      maxHandSize: maxHandSize(state, "runner"),
      freeNetOrCoreDamagePreventionRemaining:
        visibleFreeNetOrCoreDamagePreventionRemaining(state),
      runnerTraceSupportQuote: visibleRunnerTraceSupportQuote(state),
    },
    corpCredits: state.corp.credits,
    servers: state.corp.servers.map((server) => ({
      id: server.id,
      label: server.label,
      runnerAgendaStealCostQuote: {
        stateVersion: state.stateVersion,
        serverId: server.id,
        minimumCreditCost: quotePublicServerAgendaStealCost(state, server.id),
        complete: true,
      },
      statuses: visibleServerStatuses(state, server.id),
      ...counterDisplaysField([
        ...(poxCounterDisplaysForServer(state, server.id) ?? []),
        ...(agendaCostCounterDisplaysForServer(state, server.id) ?? []),
        ...(purgeableRunnerVirusCounterDisplaysForServer(state, server.id) ??
          []),
        ...(spyCounterDisplaysForServer(state, server.id) ?? []),
      ]),
      root:
        server.id === "archives"
          ? visibleCorpArchives(state, "runner")
          : server.root.map((id) =>
              visibleCorpCard(state, id, "runner", "root"),
            ),
      ice: server.ice.map((id) => {
        const card = visibleCorpCard(state, id, "runner", "ice");
        const quote = visibleEffectiveIceRunQuote(state, id, card);
        if (card.known && card.rezzed && !quote)
          throw Error("post_pass_derez_ice_quote_missing");
        return { ...card, ...(quote ? { effectiveRunQuote: quote } : {}) };
      }),
    })),
  };
}

function unresolved(before: GameState, after: GameState): boolean {
  return (
    after.runner.memoryUsed > runnerMemoryLimit(after) ||
    !!after.pendingChoice ||
    !!after.runnerCostPenaltySupportWindow ||
    after.randomCounter !== before.randomCounter ||
    JSON.stringify(after.runner.grip) !== JSON.stringify(before.runner.grip) ||
    after.runner.clicks !== before.runner.clicks ||
    after.run?.runId !== before.run?.runId ||
    after.run?.phase !== before.run?.phase ||
    JSON.stringify(after.run?.position) !== JSON.stringify(before.run?.position)
  );
}

/** Current execution and conditional preparation share the native cost/derez/
 * leave-play owners. Preparation certifies static board facts only; no future
 * full-break, entry, payment capacity or opponent response is asserted. */
export function visibleRunnerPostPassDerezQuote(
  state: GameState,
  action: LegalAction,
  hostFor: (state: GameState) => EncounterSpecialWindowHost,
  prepare: () => GameState,
): RunnerPostPassDerezQuote | undefined {
  if (
    action.side !== "runner" ||
    !["install_card", "repair_card", "trigger_ability"].includes(action.type)
  )
    return;
  const source = state.cardInstances[action.source];
  if (!source) return;
  const rule = fullyBrokenPassedIceDerezOnlyImplementationForCard(
    state,
    source.instanceId,
  );
  if (!rule) return;
  const current = action.type === "trigger_ability";
  if (current && action.payload?.runnerUtilityAbility !== rule.kind) return;
  const context = current
    ? ("current_post_pass" as const)
    : action.type === "install_card"
      ? ("prepare_install" as const)
      : ("prepare_repair" as const);
  const frame = {
    schemaVersion: "runner-post-pass-derez-v1" as const,
    visibility: "runner_private" as const,
    context,
    condition: current
      ? ("after_current_source_cost_and_derez" as const)
      : ("same_prepared_board_after_conditional_full_break_and_source_cost" as const),
    actionId: action.actionId,
    actionType: action.type,
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    runId: state.run?.runId ?? null,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    capabilityKey: rule.capabilityKey,
    capabilityId: canonicalCapabilityId(
      source.definitionId,
      rule.capabilityKey,
    ),
    cost: rule.cost,
  };
  if (
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("post_pass_derez_quote_offer_unbound");
  if (
    !current &&
    (action.targetRequirements.length ||
      action.choiceRequirements?.length ||
      action.payload?.runnerProgramTrashBeforeInstall ||
      action.costs.some((c) =>
        Object.keys(c).some((k) => !["credits", "clicks"].includes(k)),
      ))
  )
    return {
      ...frame,
      complete: false,
      reason: "additional_preparation_costs",
    };
  const prepared = current ? state : prepare();
  if (
    !current &&
    (prepared.pendingChoice ||
      prepared.runnerCostPenaltySupportWindow ||
      prepared.randomCounter !== state.randomCounter ||
      prepared.run ||
      !prepared.runner.rig.programs.includes(source.instanceId) ||
      prepared.cardInstances[source.instanceId]?.maintenance)
  )
    return { ...frame, complete: false, reason: "unresolved_preparation" };
  const candidates = current
    ? [
        {
          targetIceId: String(action.payload?.targetIceId ?? ""),
          targetServerId: state.run?.attackedServerId ?? "",
          targetIceIndex:
            state.corp.servers
              .find((s) => s.id === state.run?.attackedServerId)
              ?.ice.indexOf(String(action.payload?.targetIceId ?? "")) ?? -1,
        },
      ]
    : prepared.corp.servers.flatMap((s) =>
        s.ice
          .filter((id) => prepared.cardInstances[id]?.rezzed)
          .map((targetIceId) => ({
            targetIceId,
            targetServerId: s.id,
            targetIceIndex: s.ice.indexOf(targetIceId),
          })),
      );
  const outcomes: RunnerPostPassDerezOutcome[] = candidates.map((target) => {
    if (
      rule.cost.kind === "credit" &&
      (prepared.runner.credits < rule.cost.amount ||
        !canPayMaintenanceEntryCost(prepared, source.instanceId))
    )
      return { ...target, complete: false, reason: "unfunded_activation" };
    const after = cloneGameStateForAction(prepared);
    if (current)
      resolveFullyBrokenPassedIceDerez(hostFor(after), structuredClone(action));
    else
      applyContinuingPostPassDerezTransition(
        hostFor(after),
        source.instanceId,
        target.targetIceId,
      );
    if (unresolved(prepared, after))
      return { ...target, complete: false, reason: "unresolved_transition" };
    return { ...target, complete: true, after: board(after) };
  });
  return { ...frame, complete: true, prepared: board(prepared), outcomes };
}
