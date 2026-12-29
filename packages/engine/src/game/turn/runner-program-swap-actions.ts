import { runnerTagAvoidanceRemaining } from "../damage/runner-tag-avoidance";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  beginRunnerDepartureJournal,
  endRunnerDepartureJournal,
} from "../install/runner-departure-journal";
import { resolveRunnerDepartureReactions } from "../install/runner-departure-reactions";
import { cleanupUninstalledMaintenance } from "../state/maintenance-state";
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
  sourceId: CardInstanceId,
  definition: CardDefinition,
): LegalAction[] {
  const { state } = host;
  const binding = runnerProgramSwapBinding(state, sourceId);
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
  const reinstall = binding.rule.kind === "return_and_reinstall_same_program";
  const playCost = binding.credits;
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
      if (reinstall) {
        beginRunnerDepartureJournal(afterCost);
        try {
          host.install.returnInstalledProgramToGrip(afterCost, returnId);
          resolveRunnerDepartureReactions(
            afterCost,
            buildLegalAction(
              state,
              "runner",
              "play_event",
              definition.title,
              sourceId,
            ),
            { deterministicInstallQuote: true },
          );
        } finally {
          endRunnerDepartureJournal(afterCost);
        }
      } else {
        host.install.returnInstalledProgramToGrip(afterCost, returnId);
      }
      cleanupUninstalledMaintenance(afterCost);
      if (!afterCost.runner.grip.includes(returnId))
        throw new Error("runner_program_swap_return_cost_not_paid");
      return (
        reinstall
          ? [returnId]
          : originalHandPrograms.filter((id) => id !== returnId)
      ).flatMap((programId) =>
        buildRunnerGripProgramInstallActions(
          { ...host, state: afterCost },
          programId,
          { spendAction: false, freeInstall: reinstall },
        )
          .filter(
            (install, _, routes) =>
              !reinstall ||
              install.payload?.runnerProgramTrashBeforeInstall !== true ||
              !routes.some(
                (other) =>
                  other.payload?.runnerProgramTrashBeforeInstall !== true &&
                  other.payload?.selectedCardId ===
                    install.payload?.selectedCardId &&
                  other.payload?.selectedSubtype ===
                    install.payload?.selectedSubtype &&
                  other.payload?.hostOnCardId === install.payload?.hostOnCardId,
              ),
          )
          .map((install) => {
            const action = buildLegalAction(
              state,
              "runner",
              binding.actionType,
              reinstall
                ? `${definition.title}: ${host.cards.definitionFor(state, returnId).title}`
                : `${definition.title}: ${host.cards.definitionFor(state, returnId).title} → ${host.cards.definitionFor(state, programId).title}`,
              sourceId,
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
                cardId: sourceId,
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
                  sourceCardInstanceId: sourceId,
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
                    zoneScope: reinstall
                      ? ["runner.rig.programs"]
                      : ["runner.grip"],
                    visibility: reinstall ? "public" : "known_to_actor",
                    targetCardRef: programId,
                  },
                  ...install.targetRequirements,
                ],
              },
            );
            action.runnerProgramSwapQuote = {
              schemaVersion: "runner-program-swap-v1",
              ...(reinstall
                ? ({
                    reinstallGuaranteedTagAvoidance:
                      runnerTagAvoidanceRemaining(state) > 0 ? 1 : 0,
                  } as const)
                : {}),
              actionId: action.actionId,
              stateVersion: state.stateVersion,
              sourceCardId: sourceId,
              returnedProgramId: returnId,
              programCardId: programId,
              normalInstallActionId: install.actionId,
              removedInstalledCardIds: [
                ...state.runner.rig.programs.filter(
                  (id) => !afterCost.runner.rig.programs.includes(id),
                ),
                ...(reinstall
                  ? state.runner.rig.hardware.filter(
                      (id) => !afterCost.runner.rig.hardware.includes(id),
                    )
                  : []),
              ],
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

/** Resume the fixed public reinstall target and placement after actual departures.
 * A memory choice can become unnecessary when prevention kept a hardware source. */
export function resumeExactFreeProgramReinstall(
  host: RunnerProgramInstallOfferHost,
): LegalAction | undefined {
  const { state } = host;
  const receipt = state.pendingRunnerProgramSwap;
  if (
    !receipt ||
    receipt.returnedProgramId !== receipt.programCardId ||
    state.winner ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.pendingRunnerDepartureReactions?.length
  )
    return undefined;
  isPaidRunnerProgramSwapInstall(state, receipt.installAction);
  const routes = buildRunnerGripProgramInstallActions(
    host,
    receipt.programCardId,
    {
      spendAction: false,
      freeInstall: true,
    },
  ).filter(
    (action) =>
      action.payload?.hostOnCardId ===
        receipt.installAction.payload?.hostOnCardId &&
      action.payload?.selectedCardId ===
        receipt.installAction.payload?.selectedCardId &&
      action.payload?.selectedSubtype ===
        receipt.installAction.payload?.selectedSubtype,
  );
  const route =
    routes.find(
      (action) => action.payload?.runnerProgramTrashBeforeInstall !== true,
    ) ?? routes[0];
  if (!route) throw Error("free_program_reinstall_placement_unavailable");
  return {
    ...route,
    actionId: receipt.installAction.actionId,
    payload: {
      ...route.payload,
      runnerProgramSwapOriginActionId: receipt.originActionId,
    },
  };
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
      freeInstall: paid.returnedProgramId === paid.programCardId,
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
