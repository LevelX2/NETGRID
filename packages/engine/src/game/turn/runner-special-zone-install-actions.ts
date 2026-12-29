import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  RestrictedActionGrantState,
} from "@netgrid/shared";
import { buildLegalAction } from "./action-builders";
import { restrictedInstallPayload } from "../state/restricted-action-grants";

export type RunnerDelayedInstallSetAsideActionInput = {
  sourceCardId: CardInstanceId;
  sourceTitle: string;
  sourceDefinitionId: CardDefinitionId;
  targetCardId: CardInstanceId;
  targetDefinition: CardDefinition;
  shellCounterAmount: number;
};

export type RunnerDelayedInstallRemoveCounterActionInput = {
  sourceCardId: CardInstanceId;
  sourceTitle: string;
  sourceDefinitionId: CardDefinitionId;
  targetCardId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  remainingCountersBefore: number;
  completesPlainBreaker?: true;
};

export function buildRunnerValuPakInstallAction(
  install: LegalAction,
  grant: RestrictedActionGrantState,
): LegalAction {
  if (
    grant.remainingActions <= 0 ||
    grant.allowedCardType !== "program" ||
    grant.binding !== "consecutive"
  )
    throw new Error(
      "Valu-Pak Software Bundle requires positive restricted actions.",
    );
  return {
    ...install,
    payload: {
      ...install.payload,
      v1922ValuPakInstallAction: true,
      actionCapacityRestriction: "program_install_only",
      actionCapacityAllowedActionType: "install_card",
      actionCapacityAllowedCardType: "program",
      actionCapacityReliability: "guaranteed",
      actionCapacityExpiresAt: "side_turn_end",
      ...restrictedInstallPayload(grant),
    },
  };
}

export function buildRunnerValuPakSequenceEndAction(
  state: GameState,
  grant: RestrictedActionGrantState,
): LegalAction {
  if (
    grant.remainingActions <= 0 ||
    grant.allowedCardType !== "program" ||
    grant.binding !== "consecutive"
  ) {
    throw new Error(
      "Valu-Pak Software Bundle cannot end an inactive restricted sequence.",
    );
  }
  return buildLegalAction(
    state,
    "runner",
    "stop_restricted_action_sequence",
    grant.costProfile === "temporary_credit_bundle"
      ? "Valu-Pak-Installationssequenz beenden"
      : "Programm-Installationssequenz beenden",
    "game_rule",
    [],
    {
      v1922ValuPakSequenceStop: true,
      actionCapacityRestriction: "program_install_only",
      actionCapacityAllowedActionType: "install_card",
      actionCapacityAllowedCardType: "program",
      actionCapacityReliability: "guaranteed",
      actionCapacityExpiresAt: "side_turn_end",
      ...restrictedInstallPayload(grant),
    },
  );
}

export function buildRunnerDelayedInstallSetAsideAction(
  state: GameState,
  input: RunnerDelayedInstallSetAsideActionInput,
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "trigger_ability",
    `${input.sourceTitle}: ${input.targetDefinition.title} vorbereiten`,
    input.sourceCardId,
    [{ clicks: 1 }],
    {
      cardId: input.sourceCardId,
      delayedInstallAbility: "set_aside_from_grip",
      targetCardId: input.targetCardId,
      targetCardDefinitionId: input.targetDefinition.id,
      shellCounterAmount: input.shellCounterAmount,
      counterType: "shell",
      addedCounterAmount: input.shellCounterAmount,
      sourceDefinitionId: input.sourceDefinitionId,
      specialZone: "set_aside",
      specialZoneVisibility: "public",
      abilityFamily: "hosting-counters",
      effectKind: "counter_change",
    },
    {
      targetRequirements: [
        {
          id: "delayedInstallTarget",
          kind: "card",
          side: "runner",
          zoneScope: ["runner.grip"],
          visibility: "known_to_actor",
        },
      ],
    },
  );
}

export function buildRunnerDelayedInstallRemoveCounterAction(
  state: GameState,
  input: RunnerDelayedInstallRemoveCounterActionInput,
): LegalAction {
  return buildLegalAction(
    state,
    "runner",
    "trigger_ability",
    `${input.sourceTitle}: Shell-Counter entfernen`,
    input.sourceCardId,
    [{ credits: 1 }],
    {
      cardId: input.sourceCardId,
      delayedInstallAbility: "remove_shell_counter",
      targetCardId: input.targetCardId,
      targetCardDefinitionId: input.targetDefinitionId,
      counterType: "shell",
      removeCounterAmount: 1,
      remainingCountersBefore: input.remainingCountersBefore,
      ...(input.completesPlainBreaker
        ? { delayedInstallCompletesPlainBreaker: true }
        : {}),
      sourceDefinitionId: input.sourceDefinitionId,
      abilityFamily: "hosting-counters",
      effectKind: "counter_change",
    },
    {
      targetRequirements: [
        {
          id: "delayedInstallPreparedCard",
          kind: "card",
          side: "runner",
          zoneScope: ["special.set_aside"],
          visibility: "public",
        },
      ],
    },
  );
}
