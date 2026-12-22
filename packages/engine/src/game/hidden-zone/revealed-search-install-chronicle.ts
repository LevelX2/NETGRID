import type {
  CardDefinitionId,
  LegalAction,
  SearchInstallPhase,
} from "@netgrid/shared";

export type SearchInstallChronicleCursor = {
  originStateVersion: number;
  nextStep: number;
  revealed: CardDefinitionId[];
};

export function writeSearchInstallChronicle(
  action: LegalAction,
  source: CardDefinitionId,
  cursor: SearchInstallChronicleCursor,
  phase: SearchInstallPhase,
  installed?: { target: CardDefinitionId; credits: number },
): void {
  // Search resolution may open the choice (or establish unavailability) in the
  // same applied action. Publish only that action's final observable stage.
  const prior = action.chronicleSequence;
  const step =
    prior?.family === "revealed_search_install" &&
    prior.originStateVersion === cursor.originStateVersion
      ? prior.step
      : cursor.nextStep++;
  const status =
    phase === "searching" ||
    phase === "found" ||
    phase === "offered" ||
    phase === "installing"
      ? "open"
      : phase === "kept"
        ? "declined"
        : phase === "aborted"
          ? "aborted"
          : "completed";
  action.chronicleSequence = {
    originStateVersion: cursor.originStateVersion,
    family: "revealed_search_install",
    owner: "runner",
    source,
    step,
    status,
    role: step === 0 ? "start" : status === "open" ? "progress" : "finish",
    replacesAction: true,
    data: {
      phase,
      revealed: [...cursor.revealed],
      shuffled: phase !== "searching",
      ...(installed ? { installed } : {}),
    },
  };
}
