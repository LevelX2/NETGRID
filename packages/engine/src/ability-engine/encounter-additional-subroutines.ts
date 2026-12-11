import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { currentEncounterSelfStrengthTarget } from "./encounter-ice-strength";

/** Shared mutation/result owner for paid and automatic encounter additions. */
export function addCurrentEncounterSubroutines(
  state: GameState,
  sourceCardId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  input: {
    count: number;
    subroutineKind: "end_the_run" | "end_the_run_unless_runner_pays";
    amount?: number;
  },
) {
  currentEncounterSelfStrengthTarget(state, sourceCardId);
  const instance = state.cardInstances[sourceCardId];
  const definition = CARD_DEFINITIONS_BY_ID[sourceDefinitionId];
  if (
    !definition ||
    instance?.definitionId !== sourceDefinitionId ||
    instance.maintenance ||
    !Number.isSafeInteger(input.count) ||
    input.count < 0 ||
    !["end_the_run", "end_the_run_unless_runner_pays"].includes(
      input.subroutineKind,
    )
  )
    throw Error("encounter_subroutine_source_or_count_invalid");
  if (
    input.subroutineKind === "end_the_run_unless_runner_pays" &&
    (!Number.isSafeInteger(input.amount) || input.amount! <= 0)
  )
    throw Error("encounter_subroutine_payment_invalid");
  const run = state.run!;
  if (input.count > 0)
    run.encounterAdditionalSubroutines = [
      ...(run.encounterAdditionalSubroutines ?? []),
      ...Array.from({ length: input.count }, () => ({
        sourceCardInstanceId: sourceCardId,
        sourceDefinitionId,
        sourceTitle: definition.title,
        subroutineKind: input.subroutineKind,
        ...(input.subroutineKind === "end_the_run_unless_runner_pays"
          ? { amount: input.amount! }
          : {}),
      })),
    ];
  return {
    publicPayload: {
      currentEncounterAdditionalSubroutines: (
        run.encounterAdditionalSubroutines ?? []
      ).filter((record) => record.sourceCardInstanceId === sourceCardId).length,
      currentEncounterAdditionalSubroutineKind: input.subroutineKind,
      currentEncounterAdditionalSubroutineSourceDefinitionId:
        sourceDefinitionId,
    },
  };
}
