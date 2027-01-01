import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { buildLegalAction, type LegalActionMetadata } from "./action-builders";

export type RunnerInstallGripTargetId = "hardwareCard" | "resourceCard";
type RunnerInstallSourceZone = "runner.grip" | "runner.heap" | "special.set_aside";

export type RunnerAgendaPointInstallActionInput = {
  cardId: CardInstanceId;
  definition: CardDefinition;
  installAgendaPointCost: number;
  spentAgendaCardId: CardInstanceId;
  targetRequirementId: RunnerInstallGripTargetId;
  sourceZone: RunnerInstallSourceZone;
};

export type RunnerSelectedServerInstallActionInput = {
  cardId: CardInstanceId;
  definition: CardDefinition;
  selectedServerId: Exclude<ServerId, "new_remote">;
  selectedServerLabel: string;
};

function runnerInstallTargetMetadata(
  targetRequirementId: RunnerInstallGripTargetId,
  sourceZone: RunnerInstallSourceZone,
): LegalActionMetadata {
  return {
    targetRequirements: [
      {
        id: targetRequirementId,
        kind: "card",
        side: "runner",
        zoneScope: [sourceZone],
        visibility: "known_to_actor",
      },
    ],
  };
}

export function buildRunnerAgendaPointInstallAction(
  state: GameState,
  input: RunnerAgendaPointInstallActionInput,
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${input.definition.title} installieren`,
    input.cardId,
    [
      {
        clicks: 1,
        credits:
          input.definition.type === "resource"
            ? runnerInstallCreditCost(state, input.cardId, input.definition)
            : (input.definition.installCost ?? 0),
      },
    ],
    {
      cardId: input.cardId,
      installAgendaPointCost: input.installAgendaPointCost,
      spentAgendaCardId: input.spentAgendaCardId,
      installCostReason: "card_implementation_agenda_point_cost",
    },
    runnerInstallTargetMetadata(input.targetRequirementId, input.sourceZone),
  );
}

export function buildRunnerSelectedServerInstallAction(
  state: GameState,
  input: RunnerSelectedServerInstallActionInput,
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${input.definition.title} auf ${input.selectedServerLabel} ausrichten`,
    input.cardId,
    [
      {
        clicks: 1,
        credits: runnerInstallCreditCost(state, input.cardId, input.definition),
      },
    ],
    {
      cardId: input.cardId,
      selectedServerId: input.selectedServerId,
      selectedServerLabel: input.selectedServerLabel,
    },
    runnerInstallTargetMetadata("resourceCard", "runner.grip"),
  );
}
