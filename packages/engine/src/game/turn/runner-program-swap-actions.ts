import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { cleanupUninstalledMaintenance } from "../state/maintenance-state";
import { fixedPlayCostCredits } from "../payment/play-cost";
import {
  canReturnProgramForSwap,
  isPaidRunnerProgramSwapInstall,
  runnerProgramSwapBinding,
} from "../install/runner-program-swap-state";
import { buildLegalAction } from "./action-builders";
import {
  buildRunnerGripProgramInstallActions,
  type RunnerProgramInstallOfferHost,
} from "./runner-program-install-offers";

export type RunnerProgramSwapOfferHost = RunnerProgramInstallOfferHost & {
  install: RunnerProgramInstallOfferHost["install"] & {
    returnInstalledProgramToGrip: (
      state: GameState,
      cardId: CardInstanceId,
    ) => void;
  };
};

/** Real cost transition followed by the same normal install owner used in main phase. */
export function buildRunnerProgramSwapActions(
  host: RunnerProgramSwapOfferHost,
  eventId: CardInstanceId,
  definition: CardDefinition,
): LegalAction[] {
  const { state } = host;
  const binding = runnerProgramSwapBinding(state, eventId);
  if (
    !binding ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingRunnerProgramSwap ||
    state.runner.clicks < 1
  )
    return [];
  const playCost = fixedPlayCostCredits(definition);
  if (state.runner.credits < playCost) return [];
  const originalHandPrograms = state.runner.grip.filter((id) => {
    const c = state.cardInstances[id];
    return (
      c?.owner === "runner" &&
      c.controller === "runner" &&
      host.cards.definitionFor(state, id).type === "program"
    );
  });
  return state.runner.rig.programs
    .filter((id) => canReturnProgramForSwap(state, id))
    .flatMap((returnId) => {
      const afterCost = cloneGameStateForAction(state);
      afterCost.runner.credits -= playCost;
      host.install.returnInstalledProgramToGrip(afterCost, returnId);
      cleanupUninstalledMaintenance(afterCost);
      if (!afterCost.runner.grip.includes(returnId))
        throw new Error("runner_program_swap_return_cost_not_paid");
      return originalHandPrograms
        .filter((id) => id !== returnId)
        .flatMap((programId) =>
          buildRunnerGripProgramInstallActions(
            { ...host, state: afterCost },
            programId,
            { spendAction: false },
          ).map((install) => {
            const action = buildLegalAction(
              state,
              "runner",
              "play_event",
              `${definition.title}: ${host.cards.definitionFor(state, returnId).title} → ${host.cards.definitionFor(state, programId).title}`,
              eventId,
              [
                {
                  clicks: 1,
                  credits: playCost,
                  returnProgramToGripCardId: returnId,
                },
                ...install.costs,
              ],
              {
                ...install.payload,
                cardId: eventId,
                targetCardId: returnId,
                secondTargetCardId: programId,
                cardImplementationCapabilityBindingKind:
                  "card_spec_capability_key",
                cardImplementationAbilityId: binding.capabilityId,
                cardImplementationAbilityKey: binding.rule.capabilityKey,
                cardImplementationEffectKind: binding.rule.kind,
              },
              {
                abilityRef: {
                  sourceCardInstanceId: eventId,
                  sourceAbilityId: binding.capabilityId,
                },
                targetRequirements: [
                  {
                    id: "returnProgram",
                    kind: "card",
                    side: "runner",
                    zoneScope: ["runner.rig.programs"],
                    visibility: "public",
                    targetCardRef: returnId,
                  },
                  {
                    id: "installProgram",
                    kind: "card",
                    side: "runner",
                    zoneScope: ["runner.grip"],
                    visibility: "known_to_actor",
                    targetCardRef: programId,
                  },
                  ...install.targetRequirements,
                ],
              },
            );
            action.runnerProgramSwapQuote = {
              schemaVersion: "runner-program-swap-v1",
              actionId: action.actionId,
              stateVersion: state.stateVersion,
              eventCardId: eventId,
              returnedProgramId: returnId,
              programCardId: programId,
              normalInstallActionId: install.actionId,
              removedInstalledCardIds: state.runner.rig.programs.filter(
                (id) => !afterCost.runner.rig.programs.includes(id),
              ),
              memoryUsedAfterReturn: afterCost.runner.memoryUsed,
              memoryLimitAfterReturn: host.memory.runnerMemoryLimit(afterCost),
              installCredits: install.costs.reduce(
                (sum, c) => sum + (c.credits ?? 0),
                0,
              ),
            };
            return action;
          }),
        );
    });
}

/** Resume only the fixed original target and route after a real payment window. */
export function resumeRunnerProgramSwapActions(
  host: RunnerProgramInstallOfferHost,
): LegalAction[] {
  const paid = host.state.pendingRunnerProgramSwap;
  if (!paid) return [];
  const stored = paid.installAction;
  isPaidRunnerProgramSwapInstall(host.state, stored);
  const actions = buildRunnerGripProgramInstallActions(
    host,
    paid.programCardId,
    {
      spendAction: false,
    },
  )
    .filter(
      (action) =>
        action.actionId === paid.normalInstallActionId &&
        JSON.stringify(action.costs) === JSON.stringify(stored.costs),
    )
    .map((action) => ({
      ...action,
      actionId: stored.actionId,
      payload: {
        ...action.payload,
        runnerProgramSwapOriginActionId: paid.originActionId,
      },
    }));
  if (!actions.length)
    throw new Error("runner_program_swap_install_route_unavailable");
  return actions;
}
