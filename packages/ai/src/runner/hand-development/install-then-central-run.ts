import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;

function destinationFacts(input: AiDecisionInput, choice: PendingChoice) {
  if (
    input.side !== "runner" ||
    choice.source !== "runner.install_then_central_run"
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const rule =
    choice.sourceCardDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
          .runnerEventLongtail;
  if (
    rule?.kind !== "install_grip_then_central_run" ||
    !action ||
    !choice.sourceCardInstanceId ||
    !choice.sourceCardDefinitionId ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.choiceId !==
      `runner_install_then_central_run_${choice.sourceCardInstanceId}_${choice.stateVersion}` ||
    choice.visibility !== "public" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.length ||
    new Set(choice.options.map((o) => o.id)).size !== choice.options.length ||
    choice.options.some(
      (o) =>
        o.selectable === false ||
        (o.id !== "hq" && o.id !== "rd") ||
        o.value !== o.id,
    )
  )
    throw Error("install_then_run_ai_destination_unbound");
  return {
    action,
    sourceCardId: choice.sourceCardInstanceId,
    definitionId: choice.sourceCardDefinitionId,
  };
}

export function selectedInstallThenCentralRun(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio?: ResidentPlanPortfolio,
): string[] | undefined {
  const facts = destinationFacts(input, choice);
  if (!facts) return;
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.executionState === "executor" &&
      i.moduleId === "runner.develop_board_and_hand",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const b = current?.signal?.centralRunChoice;
  if (
    current?.kind !== "development" ||
    !b ||
    facts.action.actionId !== action.actionId ||
    b.actionId !== action.actionId ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    b.stateVersion !== choice.stateVersion ||
    b.choiceId !== choice.choiceId ||
    b.sourceCardId !== facts.sourceCardId ||
    current.signal.definitionId !== facts.definitionId ||
    !choice.options.some((o) => o.id === b.selectedOptionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the selected central to the post-install Development step.",
    );
  return [b.selectedOptionId];
}

/** Reassess the actual board after installation. No future ICE identity is assumed. */
function destinationDevelopment(
  input: AiDecisionInput,
  choice: PendingChoice,
): RunnerDevelopmentSignal[] {
  const facts = destinationFacts(input, choice);
  if (!facts) return [];
  const score = (id: string) => {
    const fort = input.playerView.servers.find((server) => server.id === id);
    if (!fort) throw Error("install_then_run_ai_fort_missing");
    return fort.ice.reduce((risk, ice) => risk + (ice.rezzed ? 3 : 1), 0);
  };
  const selectedOptionId = choice.options
    .slice()
    .sort(
      (a, b) =>
        score(a.id) - score(b.id) ||
        Number(b.id === "rd") - Number(a.id === "rd"),
    )[0]!.id;
  return [
    {
      developmentId: "post-install-run:" + choice.choiceId,
      definitionId: facts.definitionId,
      targetKind: "capability",
      phase: "execute",
      purposeCode: "start_post_install_central_run",
      evidenceCode: "post_install_visible_central_pressure",
      priorityClass: "P3",
      value: 1000,
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [facts.action.actionId],
      centralRunChoice: {
        choiceId: choice.choiceId,
        sourceCardId: facts.sourceCardId,
        actionId: facts.action.actionId,
        stateVersion: input.playerView.stateVersion,
        selectedOptionId,
      },
    },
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
    input.playerView.pendingChoice?.source === "runner.install_then_central_run"
  )
    return destinationDevelopment(input, input.playerView.pendingChoice);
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
