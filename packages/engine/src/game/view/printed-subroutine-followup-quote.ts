import type {
  CardInstanceId,
  ChoiceOption,
  ChoiceRequest,
  CorpPrintedModeFollowupEncounter,
  CorpPrintedModeFollowupQuote,
  CorpPrintedModeFollowupRoute,
  CorpPrintedModeSourceState,
  GameState,
  SubroutineDefinition,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import { normalMaintenanceRepairCost } from "../../mechanics/maintenance-repair";
import { canPayMaintenanceEntryCost } from "../../mechanics/maintenance-state";
import { corpIceRezPaymentSources } from "../payment/corp-ice-rez-payment";
import { effectiveIceRunSubroutines } from "../run/effective-ice-run-subroutines";
import { projectPrintedSubroutineModeCost } from "../run/printed-subroutine-mode-cost";
import {
  availableRunnerRunCredits,
  availableRunnerRunCreditsWithoutSupport,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "../run/run-duration-payment";
import { definitionFor } from "../state/card-server-lookup";
import {
  loseRunnerCredits,
  loseRunnerActions,
} from "../state/economy-mutation";
import { projectPrintedTraceResponseBranches } from "../trace/visible-printed-trace-response-frontier";
import { visibleCorpCard } from "./card-view";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import {
  MAX_PRINTED_FOLLOWUP_ROUTES,
  projectPrintedFollowupRezPayment,
} from "./printed-followup-rez-payment";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

type Mode = NonNullable<SubroutineDefinition["modes"]>[number];
type Reason = Extract<
  CorpPrintedModeFollowupQuote,
  { status: "unknown" }
>["reason"];
type Branch = {
  state: GameState;
  condition: CorpPrintedModeFollowupRoute["condition"];
  encounters: CorpPrintedModeFollowupEncounter[];
  stopped: boolean;
};

/** Enrich only the owning Corp actor's visible choice. The raw public choice,
 * events and the Runner view never receive an unrezzed Corp identity here.
 * No future LegalAction or opponent private-zone information is consulted. */
export function corpPrintedSubroutineFollowupQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
): CorpPrintedModeFollowupQuote | undefined {
  const receipt = choice.printedSubroutineResolution;
  const quote = option.subroutineModeQuote;
  if (
    choice.side !== "corp" ||
    choice.source !== "printed_subroutine.mode" ||
    receipt?.phase !== "mode" ||
    !quote
  )
    return undefined;
  const run = state.run;
  const sourceId = receipt.sourceCardInstanceId;
  const source = state.cardInstances[sourceId];
  const server = state.corp.servers.find((candidate) =>
    candidate.ice.includes(sourceId),
  );
  const mode = receipt.originalSubroutine.modes?.find(
    (candidate) => candidate.id === option.id,
  );
  if (
    !run ||
    !server ||
    !source ||
    !mode ||
    run.runId !== receipt.runId ||
    run.encounteredIceId !== sourceId ||
    run.attackedServerId !== server.id ||
    quote.choiceId !== choice.choiceId ||
    quote.optionId !== option.id ||
    quote.sourceCardInstanceId !== sourceId ||
    quote.sourceDefinitionId !== source.definitionId ||
    quote.runId !== run.runId
  )
    throw Error("printed_followup_choice_binding_invalid");
  const iceOrder = server.ice.slice(0, server.ice.indexOf(sourceId)).reverse();
  const binding = {
    schemaVersion: 1 as const,
    stateVersion: state.stateVersion,
    choiceId: choice.choiceId,
    optionId: option.id,
    runId: run.runId,
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: source.definitionId,
    serverId: server.id,
    iceOrder,
  };
  const unknown = (reason: Reason): CorpPrintedModeFollowupQuote => ({
    ...binding,
    status: "unknown",
    reason,
  });
  if (hasUnprovenInstalledRunnerVisibility(state))
    return unknown("hidden_runner_support");
  // Earlier routines have already resolved or been broken. Only a
  // remaining suffix would make the direct follow-up projection incomplete.
  const packet = effectiveIceRunSubroutines(state, sourceId, definitionFor(state, sourceId));
  const current = packet[receipt.subroutineIndex];
  if (
    quote.subroutineIndex !== receipt.subroutineIndex ||
    receipt.subroutineIndex !== packet.length - 1 ||
    current?.type !== "choose_mode" ||
    current.id !== receipt.originalSubroutine.id
  )
    return unknown("current_mode_projection_unavailable");
  const afterMode = projectPrintedSubroutineModeCost(state, sourceId, mode);
  if (
    afterMode.pendingMaintenanceEntryCreditRewards ||
    afterMode.pendingCorpCreditGainReplacement
  )
    return unknown("credit_gain_replacement_choice_required");
  if (
    afterMode.corpTemporaryInstallRezCredits !== undefined ||
    afterMode.run?.corpRunTemporaryCredits !== undefined
  )
    return unknown("current_mode_projection_unavailable");
  delete afterMode.pendingChoice;
  let branches: Branch[];
  const condition = {
    runnerContinues: true,
    unbrokenSubroutines: true,
  } as const;
  if (mode.subroutine.type === "initiate_trace") {
    const trace = quote.outcomeQuote?.trace;
    const projected = projectPrintedTraceResponseBranches(afterMode, {
      sourceId,
      subroutine: mode.subroutine,
      bids: [
        ...new Set([
          0,
          ...(trace?.guaranteedSuccessBid !== undefined
            ? [trace.guaranteedSuccessBid]
            : []),
        ]),
      ],
    });
    if (!projected.quote.complete)
      return unknown("trace_response_projection_unavailable");
    branches = projected.branches.map((branch) => ({
      state: branch.state,
      condition: {
        ...condition,
        traceResponseId: branch.responseId,
        corpBid: branch.corpBid,
      },
      encounters: [],
      stopped: false,
    }));
  } else {
    if (
      ![
        "runner_lose_credits",
        "runner_lose_actions",
        "end_the_run",
        "end_the_run_unless_runner_pays",
      ].includes(mode.subroutine.type)
    )
      return unknown("current_mode_projection_unavailable");
    const passage = conditionalRunnerPassage(afterMode, mode.subroutine);
    if (passage === "unknown")
      return unknown("runner_payment_projection_unavailable");
    branches = [
      {
        state: afterMode,
        condition,
        encounters: [],
        stopped: passage === "stopped",
      },
    ];
  }
  if (branches.length > MAX_PRINTED_FOLLOWUP_ROUTES)
    return unknown("route_scope_exceeded");
  for (const id of iceOrder) {
    const expanded: Branch[] = [];
    for (const branch of branches) {
      if (branch.stopped) {
        expanded.push(branch);
        continue;
      }
      const instance = branch.state.cardInstances[id];
      if (
        !instance ||
        instance.owner !== "corp" ||
        instance.controller !== "corp"
      )
        return unknown("rez_projection_unavailable");
      if (instance.maintenance) {
        expanded.push(branch);
        continue;
      }
      let states: Array<{
        state: GameState;
        payment?: CorpPrintedModeFollowupEncounter["rezPayment"];
      }>;
      if (instance.rezzed) states = [{ state: branch.state }];
      else {
        // Declining this conditional rez is a real alternative. An unaffordable
        // ICE therefore remains inactive rather than becoming a free layer.
        expanded.push(branch);
        if (expanded.length > MAX_PRINTED_FOLLOWUP_ROUTES)
          return unknown("route_scope_exceeded");
        const rez = projectPrintedFollowupRezPayment(branch.state, id);
        if (rez.status === "unknown") return unknown(rez.reason);
        states = rez.branches;
      }
      for (const projected of states) {
        const card = visibleCorpCard(projected.state, id, "corp", "ice");
        const effectiveRunQuote = visibleEffectiveIceRunQuote(
          projected.state,
          id,
          card,
        );
        if (
          !card.known ||
          !card.definitionId ||
          card.strength === undefined ||
          !card.subtypes ||
          !effectiveRunQuote
        )
          return unknown("rez_projection_unavailable");
        const implementation = cardImplementationForDefinitionId(
          card.definitionId,
        );
        if (
          implementation?.iceEncounter ||
          effectiveRunQuote.conditionalEncounterEffects?.length
        )
          return unknown("following_mode_projection_unavailable");
        const modes = followingModes(
          projected.state,
          id,
          effectiveRunQuote.subroutines,
        );
        if (!modes) return unknown("following_mode_projection_unavailable");
        for (const following of modes) {
          const paid = following.mode
            ? projectPrintedSubroutineModeCost(
                projected.state,
                id,
                following.mode,
              )
            : cloneGameStateForAction(projected.state);
          if (
            paid.pendingMaintenanceEntryCreditRewards ||
            paid.pendingCorpCreditGainReplacement
          )
            return unknown("credit_gain_replacement_choice_required");
          let stopped = false;
          const effects = following.mode
            ? [following.mode.subroutine]
            : effectiveIceRunSubroutines(paid, id, definitionFor(paid, id));
          for (const effect of effects) {
            const passage = conditionalRunnerPassage(paid, effect);
            if (passage === "unknown")
              return unknown("runner_payment_projection_unavailable");
            if (passage === "stopped") {
              stopped = true;
              break;
            }
          }
          expanded.push({
            state: paid,
            stopped,
            condition: branch.condition,
            encounters: [
              ...branch.encounters,
              {
                instanceId: id,
                definitionId: card.definitionId,
                strength: card.strength,
                subtypes: [...card.subtypes],
                rez: instance.rezzed ? "already_rezzed" : "conditional_rez",
                ...(projected.payment ? { rezPayment: projected.payment } : {}),
                ...(following.mode && following.visible
                  ? {
                      mode: {
                        subroutineIndex: 0,
                        id: following.mode.id,
                        costs: structuredClone([...following.mode.costs]),
                        subroutine: structuredClone(following.visible),
                        sourceMaintenance:
                          paid.cardInstances[id]!.maintenance === true,
                        ...(following.mode.costs.length
                          ? {
                              repairCost: normalMaintenanceRepairCost(paid, id),
                            }
                          : {}),
                      },
                    }
                  : {}),
                // Preserve the original printed break identity. The exclusive
                // selection is a separate binding, never a flattened new routine.
                effectiveRunQuote,
              },
            ],
          });
          if (expanded.length > MAX_PRINTED_FOLLOWUP_ROUTES)
            return unknown("route_scope_exceeded");
        }
      }
    }
    if (expanded.length > MAX_PRINTED_FOLLOWUP_ROUTES)
      return unknown("route_scope_exceeded");
    branches = expanded;
  }
  const sourceIds = [sourceId, ...iceOrder];
  const sourcesBefore = sourceStates(state, sourceIds);
  return {
    ...binding,
    status: "known",
    scope: "conditional_fixed_rez_and_paystop_modes",
    routes: branches.map((branch, index) => {
      const sourcesAfter = sourceStates(branch.state, sourceIds);
      const claims = new Map<CardInstanceId, number>();
      for (const encounter of branch.encounters)
        for (const payment of encounter.rezPayment?.restrictedPayments ?? [])
          claims.set(
            payment.sourceCardInstanceId,
            (claims.get(payment.sourceCardInstanceId) ?? 0) + payment.amount,
          );
      return {
        routeId: `printed_followup:${choice.choiceId}:${option.id}:${index}`,
        condition: branch.condition,
        encounters: branch.encounters,
        regularCreditsAfterRoute: branch.state.corp.credits,
        remainingRestrictedSources: corpIceRezPaymentSources(branch.state),
        reserveClaims: [...claims].map(([sourceCardInstanceId, amount]) => ({
          sourceCardInstanceId,
          amount,
        })),
        sourcesBefore,
        sourcesAfter,
        maintenanceSources: sourcesAfter.flatMap((source) =>
          source.maintenance && source.repairCost
            ? [{ instanceId: source.instanceId, repairCost: source.repairCost }]
            : [],
        ),
      };
    }),
  };
}

/** Conditional unbroken passage, using the live run-payment owner. The
 * optional decision to stop earlier is excluded by runnerContinues, while an
 * unaffordable fee terminates this branch before any later rez or income. */
function conditionalRunnerPassage(
  state: GameState,
  effect: SubroutineDefinition,
): "continued" | "stopped" | "unknown" {
  if (effect.type === "end_the_run") return "stopped";
  if (effect.type === "runner_lose_actions") {
    if (!Number.isSafeInteger(effect.amount) || effect.amount! < 0)
      return "unknown";
    loseRunnerActions(state, effect.amount!);
    return "continued";
  }
  if (effect.type === "runner_lose_credits") {
    if (!Number.isSafeInteger(effect.amount) || effect.amount! < 0)
      return "unknown";
    loseRunnerCredits(state, effect.amount!);
    return "continued";
  }
  if (
    effect.type !== "end_the_run_unless_runner_pays" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount! <= 0
  )
    return "unknown";
  const host = runDurationPaymentHost(state);
  if (availableRunnerRunCredits(host) < effect.amount!) return "stopped";
  if (availableRunnerRunCreditsWithoutSupport(host) < effect.amount!)
    return "unknown";
  const payment = spendRunnerRunCredits(host, effect.amount!);
  if (!payment.paid) return "unknown";
  return "continued";
}

function sourceStates(
  state: GameState,
  ids: CardInstanceId[],
): CorpPrintedModeSourceState[] {
  return ids.map((id) => {
    const instance = state.cardInstances[id];
    if (!instance) throw Error("printed_followup_state_source_missing");
    return {
      instanceId: id,
      definitionId: instance.definitionId,
      rezzed: instance.rezzed === true,
      maintenance: instance.maintenance === true,
      ...(instance.maintenance
        ? { repairCost: normalMaintenanceRepairCost(state, id) }
        : {}),
    };
  });
}

function followingModes(
  state: GameState,
  id: CardInstanceId,
  visible: VisibleEffectiveSubroutine[],
): Array<{ mode?: Mode; visible?: VisibleEffectiveSubroutine }> | undefined {
  const routines = effectiveIceRunSubroutines(
    state,
    id,
    definitionFor(state, id),
  );
  if (routines.some((routine) => routine.type === "choose_mode")) {
    const routine = routines[0],
      shown = visible[0];
    if (
      routines.length !== 1 ||
      routine?.type !== "choose_mode" ||
      shown?.type !== "choose_mode" ||
      !routine.modes
    )
      return undefined;
    if (
      routine.modes.some(
        (mode) =>
          (mode.subroutine.type !== "end_the_run" &&
            (![
              "end_the_run_unless_runner_pays",
              "runner_lose_actions",
            ].includes(mode.subroutine.type) ||
              !Number.isSafeInteger(mode.subroutine.amount) ||
              mode.subroutine.amount! <= 0)) ||
          mode.costs.some(
            (cost) => cost.kind !== "enter_maintenance" || cost.amount !== 1,
          ),
      )
    )
      return undefined;
    const result = [];
    for (const mode of routine.modes) {
      if (mode.costs.length && !canPayMaintenanceEntryCost(state, id)) continue;
      const counterpart = shown.modes?.find(
        (candidate) => candidate.id === mode.id,
      );
      if (!counterpart) return undefined;
      result.push({ mode, visible: counterpart.subroutine });
    }
    return result;
  }
  // These fixed effects do not change Corp funding, installed sources, or
  // later ICE derivation. Runner passage remains the existing path owner's job.
  return routines.every((routine) =>
    [
      "end_the_run",
      "end_the_run_unless_runner_pays",
      "runner_lose_credits",
    ].includes(routine.type),
  )
    ? [{}]
    : undefined;
}
