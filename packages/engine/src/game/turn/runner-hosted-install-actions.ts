import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { buildLegalAction } from "./action-builders";

export type RunnerInstallToHostActionInput = {
  cardId: CardInstanceId;
  definition: CardDefinition;
  hostCardId: CardInstanceId;
  hostTitle: string;
  target?: RunnerProgramInstallTarget;
};

export type RunnerProgramInstallTarget =
  | { kind: "installed_ice"; selectedCardId: CardInstanceId }
  | { kind: "icebreaker_subtype"; selectedSubtype: string };

export function programInstallBinding(
  state: GameState,
  target?: RunnerProgramInstallTarget,
  hostId?: CardInstanceId,
) {
  const targetRequirements: LegalAction["targetRequirements"] = hostId
    ? [runnerHostTarget(state, hostId)]
    : [];
  if (target?.kind === "installed_ice")
    targetRequirements.push({
      id: "targetIce",
      kind: "card",
      side: "corp",
      zoneScope: ["corp.servers.ice"],
      visibility: "public",
      ...(hostId ? { targetCardRef: target.selectedCardId } : {}),
    });
  const payload =
    target?.kind === "installed_ice"
      ? { selectedCardId: target.selectedCardId }
      : target?.kind === "icebreaker_subtype"
        ? { selectedSubtype: target.selectedSubtype }
        : {};
  return {
    payload,
    options: {
      targetRequirements,
      ...(target?.kind === "icebreaker_subtype"
        ? { executionParameters: { selectedSubtype: target.selectedSubtype } }
        : {}),
    },
  };
}

export function buildRunnerHostedProgramInstallAction(
  state: GameState,
  input: RunnerInstallToHostActionInput,
): LegalAction {
  const binding = programInstallBinding(state, input.target, input.hostCardId);
  return buildLegalAction(
    state,
    "runner",
    "install_card",
    `${input.definition.title} in ${input.hostTitle} hosten`,
    input.cardId,
    [{ clicks: 1, credits: input.definition.installCost ?? 0 }],
    {
      cardId: input.cardId,
      hostOnCardId: input.hostCardId,
      ...binding.payload,
    },
    binding.options,
  );
}

export function runnerHostTarget(
  state: GameState,
  hostCardId: CardInstanceId,
): LegalAction["targetRequirements"][number] {
  const inPrograms = state.runner.rig.programs.includes(hostCardId);
  const inHardware = state.runner.rig.hardware.includes(hostCardId);
  if (inPrograms === inHardware)
    throw new Error("runtime_invalid_runner_program_install_host_binding");
  return {
    id: "hostProgram",
    kind: "card",
    side: "runner",
    zoneScope: [inPrograms ? "runner.rig.programs" : "runner.rig.hardware"],
    targetCardRef: hostCardId,
    visibility: "public",
  };
}
