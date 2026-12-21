import { parseCanonicalCapabilityId } from "@netgrid/cards/engine";
import type { LegalAction } from "@netgrid/shared";
import { buildLegalAction } from "../turn/action-builders";
import { buildRunnerGripProgramInstallActions } from "../turn/runner-program-install-offers";
import type { RunnerProgramInstallOfferHost } from "../turn/runner-program-install-offers";
import { cloneGameStateForAction } from "../apply-action-state";
import { payMaintenanceEntryCost } from "../state/maintenance-state";
import { preEncounterInstallSources } from "./pre-encounter-install-window";

/** The ordinary program installer supplies all targets, MU/host routes and credit payments. */
export function buildPreEncounterInstallActions(
  host: RunnerProgramInstallOfferHost,
): LegalAction[] {
  const { state } = host,
    run = state.run,
    window = run?.preEncounterInstallWindow;
  if (
    !run ||
    !window ||
    window.closing ||
    state.activeSide !== "runner" ||
    run.phase !== "approach_ice" ||
    state.timingPoint !== "run.approach_ice" ||
    run.approachedIceId !== window.iceId ||
    !state.cardInstances[window.iceId]?.rezzed
  )
    return [];
  const paid = window.installation;
  const sources = paid
    ? [
        {
          sourceCardId: paid.sourceCardId,
          sourceDefinitionId: paid.sourceDefinitionId,
          capabilityId: paid.capabilityId,
          creditDiscount: paid.creditDiscount ?? 0,
        },
      ]
    : preEncounterInstallSources(state);
  const actions = sources.flatMap((binding) => {
    const afterCost = paid ? state : cloneGameStateForAction(state);
    if (!paid) payMaintenanceEntryCost(afterCost, binding.sourceCardId);
    return (paid ? [paid.programCardId] : state.runner.grip).flatMap(
      (programId) =>
        buildRunnerGripProgramInstallActions(
          { ...host, state: afterCost },
          programId,
          { spendAction: false, effectCreditDiscount: binding.creditDiscount },
        ).map((install) => {
          const action = buildLegalAction(
            state,
            "runner",
            "install_card",
            `${host.cards.definitionFor(state, binding.sourceCardId).title}: ${install.label}`,
            binding.sourceCardId,
            [
              ...install.costs,
              { maintenanceSourceCardId: binding.sourceCardId },
            ],
            {
              ...install.payload,
              cardImplementationCapabilityBindingKind:
                "card_spec_capability_key",
              cardImplementationAbilityId: binding.capabilityId,
              cardImplementationAbilityKey: parseCanonicalCapabilityId(
                binding.capabilityId,
              ).capabilityKey,
              preEncounterInstallSourceId: binding.sourceCardId,
              preEncounterInstallCapabilityId: binding.capabilityId,
              iceId: window.iceId,
            },
            {
              ...install,
              targetRequirements: [
                {
                  id: "installProgram",
                  kind: "card",
                  side: "runner",
                  zoneScope: ["runner.grip"],
                  visibility: "known_to_actor",
                },
                ...install.targetRequirements,
              ],
              abilityRef: {
                sourceCardInstanceId: binding.sourceCardId,
                sourceAbilityId: binding.capabilityId,
              },
            },
          );
          return action;
        }),
    );
  });
  if (!paid)
    actions.push(
      buildLegalAction(
        state,
        "runner",
        "continue_run",
        "Begegnung beginnen",
        "game_rule",
        [],
        {
          preEncounterInstallContinue: true,
          iceId: window.iceId,
          serverId: run.attackedServerId,
        },
      ),
    );
  return actions;
}
