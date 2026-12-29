import { buildRunnerProgramInstallAction } from "./runner-install-actions";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  RestrictedActionGrantState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import {
  buildRunnerDelayedInstallRemoveCounterAction,
  buildRunnerDelayedInstallSetAsideAction,
  buildRunnerValuPakInstallAction,
  buildRunnerValuPakSequenceEndAction,
} from "./runner-special-zone-install-actions";

function runnerCardDefinition(
  id: number | string,
  type: CardDefinition["type"],
  title: string,
  installCost = 0,
): CardDefinition {
  return {
    id: typeof id === "number" ? id : syntheticCardDefinitionId(id),
    title,
    side: "runner",
    type,
    subtypes: [],
    implementationStatus: "playable_mvp",
    installCost,
    rulesText: "",
    mechanics: [],
  };
}

describe("runner special zone install action builders", () => {
  it("builds Valu-Pak install and sequence-stop actions without mutating state", () => {
    const state = createGame({
      seed: "arch-12-valu-pak-actions",
      setupMode: "completed",
    });
    const before = structuredClone(state);
    const cardId = "valu_pak_program" as CardInstanceId;

    const offer = buildRunnerProgramInstallAction(
      state,
      cardId,
      runnerCardDefinition(cardId, "program", "Valu-Pak Program", 1),
    );
    const grant: RestrictedActionGrantState = {
      side: "runner",
      sourceCardInstanceId: "valu_pak_source" as CardInstanceId,
      sourceDefinitionId: 329,
      actionType: "install_card",
      allowedCardType: "program",
      binding: "consecutive",
      grantedActions: 5,
      remainingActions: 5,
      costProfile: "temporary_credit_bundle",
      temporaryCredits: { amount: 1, usableFor: "runner_program_install" },
      cleanupTiming: "side_turn_end",
    };
    const inputs = structuredClone({ offer, grant });
    const install = buildRunnerValuPakInstallAction(offer, grant);
    const endSequence = buildRunnerValuPakSequenceEndAction(state, grant);
    expect({ offer, grant }).toEqual(inputs);
    for (const action of [install, endSequence]) {
      expect(action.payload).toMatchObject({
        restrictedActionGrantSourceInstanceId: grant.sourceCardInstanceId,
        restrictedActionGrantSourceDefinitionId: grant.sourceDefinitionId,
      });
    }

    expect(install).toMatchObject({
      actionId: "rc.valu_pak_program.valu_pak_program",
      side: "runner",
      type: "install_card",
      label: "Valu-Pak Program installieren",
      source: cardId,
      costs: [{ clicks: 1, credits: 1 }],
      payload: {
        cardId,
        v1922ValuPakInstallAction: true,
        actionCapacityRestriction: "program_install_only",
        actionCapacityAllowedActionType: "install_card",
        actionCapacityAllowedCardType: "program",
        actionCapacityReliability: "guaranteed",
        actionCapacityExpiresAt: "side_turn_end",
        restrictedActionGrantActionType: "install_card",
        restrictedActionGrantCostProfile: "temporary_credit_bundle",
        restrictedActionGrantRemainingActions: 5,
      },
      targetRequirements: [],
      visibility: "public",
    });
    expect(endSequence).toMatchObject({
      actionId: "ru",
      side: "runner",
      type: "stop_restricted_action_sequence",
      label: "Valu-Pak-Installationssequenz beenden",
      source: "game_rule",
      costs: [],
      payload: {
        v1922ValuPakSequenceStop: true,
        actionCapacityRestriction: "program_install_only",
        actionCapacityAllowedActionType: "install_card",
        actionCapacityAllowedCardType: "program",
        actionCapacityReliability: "guaranteed",
        actionCapacityExpiresAt: "side_turn_end",
        restrictedActionGrantActionType: "install_card",
        restrictedActionGrantCostProfile: "temporary_credit_bundle",
        restrictedActionGrantRemainingActions: 5,
      },
      visibility: "private_to_actor",
    });
    expect(state).toEqual(before);
  });

  it("builds Shell Traders set-aside and remove-counter actions without mutating state", () => {
    const state = createGame({
      seed: "arch-12-shell-traders-actions",
      setupMode: "completed",
    });
    const before = structuredClone(state);
    const sourceCardId = "shell_traders_source" as CardInstanceId;
    const targetCardId = "shell_traders_target" as CardInstanceId;
    const sourceDefinitionId = 190454860 as CardDefinitionId;
    const targetDefinition = runnerCardDefinition(
      "runner_shell_target_definition",
      "program",
      "Prepared Program",
      3,
    );

    const setAside = buildRunnerDelayedInstallSetAsideAction(state, {
      sourceCardId,
      sourceTitle: "The Shell Traders",
      sourceDefinitionId,
      targetCardId,
      targetDefinition,
      shellCounterAmount: 3,
    });
    const removeCounter = buildRunnerDelayedInstallRemoveCounterAction(state, {
      sourceCardId,
      sourceTitle: "The Shell Traders",
      sourceDefinitionId,
      targetCardId,
      targetDefinitionId: targetDefinition.id,
      remainingCountersBefore: 2,
    });

    expect(setAside).toMatchObject({
      actionId:
        "rx.shell_traders_source.shell_traders_source.shell.shell_traders_target.set_aside_from_grip.shell_traders_target",
      side: "runner",
      type: "trigger_ability",
      label: "The Shell Traders: Prepared Program vorbereiten",
      source: sourceCardId,
      costs: [{ clicks: 1 }],
      payload: {
        cardId: sourceCardId,
        delayedInstallAbility: "set_aside_from_grip",
        targetCardId,
        targetCardDefinitionId: targetDefinition.id,
        shellCounterAmount: 3,
        counterType: "shell",
        addedCounterAmount: 3,
        sourceDefinitionId,
        specialZone: "set_aside",
        specialZoneVisibility: "public",
        abilityFamily: "hosting-counters",
        effectKind: "counter_change",
      },
      targetRequirements: [
        {
          id: "delayedInstallTarget",
          kind: "card",
          side: "runner",
          zoneScope: ["runner.grip"],
          visibility: "known_to_actor",
        },
      ],
      visibility: "public",
    });
    expect(removeCounter).toMatchObject({
      actionId:
        "rx.shell_traders_source.shell_traders_source.shell.shell_traders_target.remove_shell_counter.shell_traders_target",
      side: "runner",
      type: "trigger_ability",
      label: "The Shell Traders: Shell-Counter entfernen",
      source: sourceCardId,
      costs: [{ credits: 1 }],
      payload: {
        cardId: sourceCardId,
        delayedInstallAbility: "remove_shell_counter",
        targetCardId,
        targetCardDefinitionId: targetDefinition.id,
        counterType: "shell",
        removeCounterAmount: 1,
        remainingCountersBefore: 2,
        sourceDefinitionId,
        abilityFamily: "hosting-counters",
        effectKind: "counter_change",
      },
      targetRequirements: [
        {
          id: "delayedInstallPreparedCard",
          kind: "card",
          side: "runner",
          zoneScope: ["special.set_aside"],
          visibility: "public",
        },
      ],
      visibility: "public",
    });
    expect(state).toEqual(before);
  });
});
