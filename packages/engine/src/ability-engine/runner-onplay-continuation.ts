import type { ChronicleOutputContext } from "../mechanics/chronicle-output-context";
import { reportFreeMaintenance } from "../mechanics/chronicle-flow-cursor";
import type { GameState, LegalAction } from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { executeOnPlayCardImplementationAbility } from "./card-implementation-runtime-onplay";
import {
  ON_PLAY_TAG_CHOICE,
  reportOnPlayTagChoice,
  runnerOnPlayBinding,
  runnerOnPlayTagMaximum,
} from "./runner-onplay-continuation-state";

type RunnerOnPlayContinuationPorts = {
  openFreeMaintenanceChoice(state: GameState, action: LegalAction): boolean;
  resumeGripHardwareReveal(
    deps: CardImplementationRuntimeDependencies,
    state: GameState,
    action: LegalAction,
  ): boolean;
};

/** Resume only after the actual draw, its taxes, replacements and tag reactions. */
export function resumeRunnerOnPlay(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  ports: RunnerOnPlayContinuationPorts,
  output?: ChronicleOutputContext,
): void {
  if (state.winner) {
    delete state.pendingRunnerOnPlay;
    return;
  }
  while (
    state.pendingRunnerOnPlay &&
    !state.pendingChoice &&
    !state.runnerDrawSequence &&
    !state.eventModificationWindow &&
    !state.pendingAddTagContinuation
  ) {
    const { pending, definition } = runnerOnPlayBinding(state);
    state.activeSide = "runner";
    if (pending.stage === "hardware_reveal_choice") {
      if (ports.resumeGripHardwareReveal(deps, state, action)) return;
      continue;
    }
    if (pending.stage === "free_maintenance_choice") {
      if (ports.openFreeMaintenanceChoice(state, action)) return;
      reportFreeMaintenance(state, action, pending.freeMaintenanceChronicle, pending.sourceDefinitionId, "unavailable");
      delete state.pendingRunnerOnPlay;
      continue;
    }
    if (pending.stage === "tag_choice") {
      const maximum = runnerOnPlayTagMaximum(state);
      if (pending.selectedTagAmount === undefined && maximum > 0) {
        state.pendingChoice = {
          choiceId: `on_play_remove_tags_${pending.sourceCardId}_${state.stateVersion + 1}`,
          source: ON_PLAY_TAG_CHOICE,
          sourceCardInstanceId: pending.sourceCardId,
          sourceCardDefinitionId: pending.sourceDefinitionId,
          presentationKey: "on_play_remove_tags",
          side: "runner",
          kind: "select_option",
          prompt: "Anzahl zu entfernender Tags wählen",
          minSelections: 1,
          maxSelections: 1,
          visibility: "public",
          stateVersion: state.stateVersion + 1,
          options: Array.from({ length: maximum + 1 }, (_, index) => {
            const amount = maximum - index;
            return {
              id: `remove_${amount}`,
              value: amount,
              label: `${amount} Tags entfernen`,
              metadata: { amount },
            };
          }),
        };
        reportOnPlayTagChoice(state, action, "offered");
        return;
      }
      pending.selectedTagAmount ??= 0;
      if (
        !Number.isSafeInteger(pending.selectedTagAmount) ||
        pending.selectedTagAmount < 0 ||
        pending.selectedTagAmount > maximum
      )
        throw Error("runner_on_play_tag_amount_invalid");
    }
    const resumed = structuredClone(pending.originAction);
    delete resumed.resolvedEffects;
    delete resumed.freeMaintenanceChronicle;
    delete state.pendingRunnerOnPlay;
    executeOnPlayCardImplementationAbility(
      deps,
      state,
      resumed,
      definition,
      pending.sourceCardId,
      {
        startEffectIndex: pending.nextEffectIndex,
        creditGainOrdinal: pending.creditGainOrdinal,
        skipLegalityCheck: true,
        ...(pending.freeMaintenanceChronicle && { freeMaintenanceChronicle: pending.freeMaintenanceChronicle }),
        ...(pending.selectedTagAmount !== undefined
          ? { selectedTagAmount: pending.selectedTagAmount }
          : {}),
      },
    output,
    );
    // Only new execution results cross into this event, never the original
    // play's draw/cost projections or already published effects.
    const results = Object.fromEntries(
      Object.entries(resumed.payload ?? {}).filter(
        ([key, value]) => value !== pending.originAction.payload?.[key],
      ),
    );
    action.payload = { ...action.payload, ...results };
    if (resumed.freeMaintenanceChronicle) {
      const report = resumed.freeMaintenanceChronicle as NonNullable<LegalAction["freeMaintenanceChronicle"]>;
      const offset = action.resolvedEffects?.length ?? 0;
      reportFreeMaintenance(state, action, pending.freeMaintenanceChronicle, pending.sourceDefinitionId,
        report.phase, report.effectIds.map(id => id + offset));
    }
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...(resumed.resolvedEffects ?? []),
    ];
  }
}
