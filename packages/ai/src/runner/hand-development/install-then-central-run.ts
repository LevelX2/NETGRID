import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;

/** Evaluate the post-install position and only the Engine's legal destination rows. */
export function selectedInstallThenCentralRun(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
): string[] | undefined {
  if (
    input.side !== "runner" ||
    choice.source !== "runner.install_then_central_run"
  )
    return;
  const rule =
    choice.sourceCardDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
          .runnerEventLongtail;
  if (
    rule?.kind !== "install_grip_then_central_run" ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.length ||
    choice.options.some((option) => option.id !== "hq" && option.id !== "rd")
  )
    throw Error("install_then_run_ai_destination_unbound");
  const score = (id: string) => {
    const fort = input.playerView.servers.find((server) => server.id === id);
    if (!fort) throw Error("install_then_run_ai_fort_missing");
    return fort.ice.reduce((risk, ice) => risk + (ice.rezzed ? 3 : 1), 0);
  };
  return [
    choice.options
      .slice()
      .sort(
        (a, b) =>
          score(a.id) - score(b.id) ||
          Number(b.id === "rd") - Number(a.id === "rd"),
      )[0]!.id,
  ];
}

/** One candidate for the paid Prep; the Engine keeps both actual later choices.
 * Use publicly cheap paths to value the double action, without claiming a run
 * is successful or assuming a hidden ICE identity. */
export function installThenCentralRunDevelopments(
  input: AiDecisionInput,
  candidates: readonly import("../../action-semantic-candidate-types").ActionSemanticCandidate[],
): import("./development-types").RunnerDevelopmentSignal[] {
  if (
    input.side !== "runner" ||
    input.playerView.pendingChoice ||
    input.playerView.run
  )
    return [];
  const cheapFort = input.playerView.servers.some(
    (fort) =>
      (fort.id === "hq" || fort.id === "rd") &&
      fort.ice.every((ice) => !ice.rezzed) &&
      (fort.ice.length === 0 ||
        (fort.ice.length === 1 && input.playerView.opponent.credits <= 1)),
  );
  return candidates.flatMap((candidate) => {
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.type !== "play_event" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.payload?.runnerEventInstallThenCentralRun !== true ||
      candidate.sourceDefinitionId === undefined ||
      planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine
        .runnerEventLongtail?.kind !== "install_grip_then_central_run"
    )
      return [];
    return [
      {
        developmentId: "install-then-central-run:" + action.actionId,
        targetKind: "capability" as const,
        definitionId: candidate.sourceDefinitionId,
        phase: "execute" as const,
        purposeCode: "develop_rig_then_pressure_central",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [action.actionId],
        priorityClass: cheapFort ? ("P4" as const) : ("P6" as const),
        value: cheapFort ? 110 : 12,
        evidenceCode: cheapFort
          ? "engine_paid_rig_development_with_cheap_central"
          : "engine_paid_rig_development_protected_centrals",
      },
    ];
  });
}
