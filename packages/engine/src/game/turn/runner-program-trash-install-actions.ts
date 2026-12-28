import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { buildLegalAction } from "./action-builders";
import { runnerHostTarget } from "./runner-hosted-install-actions";
import { programReplacementDeficit } from "../install/program-replacement-memory";

export function buildRunnerProgramTrashBeforeInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  target?:
    | { kind: "installed_ice"; selectedCardId: CardInstanceId }
    | { kind: "icebreaker_subtype"; selectedSubtype: string },
  hostOnCardId?: CardInstanceId,
): LegalAction {
  const targetPayload =
    target?.kind === "installed_ice"
      ? { selectedCardId: target.selectedCardId }
      : target?.kind === "icebreaker_subtype"
        ? { selectedSubtype: target.selectedSubtype }
        : {};
  const targetRequirements: LegalAction["targetRequirements"] = [];
  if (hostOnCardId)
    targetRequirements.push(runnerHostTarget(state, hostOnCardId));
  if (target?.kind === "installed_ice")
    targetRequirements.push({
      id: "targetIce",
      kind: "card",
      side: "corp",
      zoneScope: ["corp.servers.ice"],
      visibility: "public",
    });
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${definition.title} mit Programmtrash installieren`,
    cardId,
    [{ clicks: 1, credits: definition.installCost ?? 0 }],
    {
      cardId,
      ...targetPayload,
      ...(hostOnCardId
        ? {
            hostOnCardId,
            runnerHostMemoryToFree: programReplacementDeficit(
              state,
              cardId,
              hostOnCardId,
            ),
          }
        : {}),
      runnerProgramTrashBeforeInstall: true,
    },
    {
      targetRequirements,
      ...(target?.kind === "icebreaker_subtype"
        ? { executionParameters: { selectedSubtype: target.selectedSubtype } }
        : {}),
    },
  );
}
