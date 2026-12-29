import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { buildLegalAction } from "./action-builders";
import type { RunnerProgramInstallTarget } from "../install/runner-program-install-targets";
import { programInstallBinding } from "./runner-hosted-install-actions";
import { programReplacementDeficit } from "../install/program-replacement-memory";

export function buildRunnerProgramTrashBeforeInstallAction(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  target?: RunnerProgramInstallTarget,
  hostOnCardId?: CardInstanceId,
): LegalAction {
  const binding = programInstallBinding(state, target, hostOnCardId);
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${definition.title} mit Programmtrash installieren`,
    cardId,
    [{ clicks: 1, credits: definition.installCost ?? 0 }],
    {
      cardId,
      ...binding.payload,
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
    binding.options,
  );
}
