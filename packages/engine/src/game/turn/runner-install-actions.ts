import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { buildLegalAction } from "./action-builders";
import { deterministicOnInstallResourcePayload } from "../../ability-engine/card-implementation-runtime-shared";

export function buildRunnerProgramInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${definition.title} installieren`,
    cardId,
    [{ clicks: 1, credits: definition.installCost ?? 0 }],
    { cardId },
  );
}

export function buildRunnerHardwareInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${definition.title} installieren`,
    cardId,
    [{ clicks: 1, credits: definition.installCost ?? 0 }],
    { cardId },
  );
}

export function buildRunnerResourceInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  selectedAgendaSubtype?: "black_ops" | "gray_ops" | "research",
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${definition.title} installieren`,
    cardId,
    [
      {
        clicks: 1,
        credits: runnerInstallCreditCost(state, cardId, definition),
      },
    ],
    {
      cardId,
      ...deterministicOnInstallResourcePayload(definition, "runner"),
      ...(selectedAgendaSubtype
        ? {
            selectedSubtype: selectedAgendaSubtype,
            licenseAgendaSubtype: selectedAgendaSubtype,
          }
        : {}),
    },
    {
      targetRequirements: [
        {
          id: "resourceCard",
          kind: "card",
          side: "runner",
          zoneScope: ["runner.grip"],
          visibility: "known_to_actor",
        },
      ],
    },
  );
}
