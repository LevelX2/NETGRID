import { recordCorpProgramInstallMarkerOpportunity } from "./corp-program-install-marker";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CounterType,
  GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export type RunnerProgramInstallInstancePatch = Partial<
  Pick<
    CardInstance,
    "hostedOn" | "selectedCardId" | "selectedServerId" | "selectedSubtype"
  >
>;

export type RunnerProgramRigInstallInput = {
  state: GameState;
  cardId: CardInstanceId;
  definition: CardDefinition;
  usesMemory: boolean;
  mustInstance: (cardId: CardInstanceId) => CardInstance;
  setCardCounter: (
    cardId: CardInstanceId,
    counterType: CounterType,
    amount: number,
  ) => void;
  addCardCounter: (
    cardId: CardInstanceId,
    counterType: CounterType,
    amount: number,
  ) => void;
  shouldLoadLegacyRecurringCredits: (definition: CardDefinition) => boolean;
  instancePatch?: RunnerProgramInstallInstancePatch;
};

export function shouldAddGenericInstallVirusCounter(
  definition: CardDefinition,
): boolean {
  return (
    definition.mechanics.includes("virus") &&
    !cardImplementationForDefinitionId(definition.id)?.virusCounter
  );
}

export function completeRunnerProgramRigInstall(
  input: RunnerProgramRigInstallInput,
): void {
  const {
    state,
    cardId,
    definition,
    usesMemory,
    mustInstance,
    setCardCounter,
    addCardCounter,
    shouldLoadLegacyRecurringCredits,
    instancePatch,
  } = input;

  const instance = mustInstance(cardId);
  if (state.runner.rig.programs.includes(cardId))
    throw new Error("runner_program_already_installed");
  if (usesMemory) {
    const cost = definition.memoryCost ?? 0;
    if (!Number.isSafeInteger(cost) || cost < 0)
      throw new Error("runner_program_memory_cost_invalid");
    state.runner.memoryUsed += cost;
  }
  state.runner.rig.programs.push(cardId);
  state.cardInstances[cardId] = {
    ...instance,
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "rig" },
    ...(instancePatch ?? {}),
  };
  recordCorpProgramInstallMarkerOpportunity(state, cardId, definition.id);
  if (shouldLoadLegacyRecurringCredits(definition))
    setCardCounter(
      cardId,
      "recurring_credit",
      definition.recurringCredits ?? 0,
    );
  if (shouldAddGenericInstallVirusCounter(definition))
    addCardCounter(cardId, "virus", 1);
}
