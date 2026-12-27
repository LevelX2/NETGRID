import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import { applyAction, CARD_DEFINITIONS_BY_ID, createGameAfterSetup, getLegalActions } from "../../index";
import { toRunnerTurn, apply, toRunnerTurnFromCorpMain } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  buildRunnerHardwareInstallAction,
  buildRunnerProgramInstallAction,
  buildRunnerResourceInstallAction,
} from "./runner-install-actions";

function addGripFixture(
  state: GameState,
  cardId: CardInstanceId,
  definitionId: number,
) {
  state.runner.grip.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
}

function runnerCardDefinition(
  id: number | string,
  type: CardDefinition["type"],
  title: string,
  installCost: number,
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

describe("runner install main actions", () => {
  it("builds a simple Runner program install action with stable ID and payload", () => {
    const state = createGame({
      seed: "arch-6-runner-program-install",
      setupMode: "completed",
    });
    const cardId = "runner_program_test" as CardInstanceId;
    addGripFixture(state, cardId, syntheticCardDefinitionId(cardId));

    expect(
      buildRunnerProgramInstallAction(
        state,
        cardId,
        runnerCardDefinition(cardId, "program", "Test Program", 2),
      ),
    ).toMatchObject({
      actionId: "rc.runner_program_test.runner_program_test",
      side: "runner",
      type: "install_card",
      label: "Test Program installieren",
      source: cardId,
      costs: [{ clicks: 1, credits: 2 }],
      payload: { cardId },
      targetRequirements: [],
      visibility: "public",
    });
  });

  it("quotes a canonical on-install credit gain on the resource LegalAction", () => {
    const game = toRunnerTurn(createGameAfterSetup({ seed: "arch-6-runner-resource-install-credit-quote" }));
    const cardId = "loan-instance" as CardInstanceId;
    addGripFixture(game, cardId, 380);
    expect(
      buildRunnerResourceInstallAction(
        game,
        cardId,
        CARD_DEFINITIONS_BY_ID[380]!,
      ).payload,
    ).toMatchObject({
      cardId: "loan-instance",
      gainCreditsAmount: 12,
    });
    const offer = getLegalActions(game, "runner").find(
      (action) => action.type === "install_card" && action.source === cardId,
    );
    expect(offer?.payload).toMatchObject({ gainCreditsAmount: 12 });
    if (!offer) throw new Error("Missing native Loan from Chiba installation");
    const result = applyAction(game, {
      matchId: game.matchId, side: "runner", actionId: offer.actionId,
      clientKnownStateVersion: game.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.code);
    const installed = result.state;
    expect(installed.runner.clicks).toBe(game.runner.clicks - 1);
    expect(installed.runner.credits).toBe(game.runner.credits + 12);
    expect(installed.runner.rig.resources).toContain(cardId);
    const closing = apply(installed, "runner", (action) =>
      action.payload?.runnerEndTurnActionsForgone === installed.runner.clicks,
    );
    const ended = apply(closing, "runner", (action) =>
      action.type === "end_turn" && action.payload?.cardImplementationLifecycleAction !== "end_of_runner_turn",
    );
    const corpTurn = apply(ended, "corp", (action) => action.type === "mandatory_draw");
    expect(corpTurn.runner.credits).toBe(installed.runner.credits);
    expect(corpTurn.runner.rig.resources).toContain(cardId);
    const runnerTurn = toRunnerTurnFromCorpMain(corpTurn);
    expect(runnerTurn.runner.credits).toBe(installed.runner.credits - 1);
    expect(runnerTurn.runner.rig.resources).toContain(cardId);
  });

  it("builds a simple Runner hardware install action with stable ID and payload", () => {
    const state = createGame({
      seed: "arch-6-runner-hardware-install",
      setupMode: "completed",
    });
    const cardId = "runner_hardware_test" as CardInstanceId;
    addGripFixture(state, cardId, syntheticCardDefinitionId(cardId));

    expect(
      buildRunnerHardwareInstallAction(
        state,
        cardId,
        runnerCardDefinition(cardId, "hardware", "Test Hardware", 3),
      ),
    ).toMatchObject({
      actionId: "rc.runner_hardware_test.runner_hardware_test",
      side: "runner",
      type: "install_card",
      label: "Test Hardware installieren",
      source: cardId,
      costs: [{ clicks: 1, credits: 3 }],
      payload: { cardId },
      targetRequirements: [],
      visibility: "public",
    });
  });

  it("builds a simple Runner resource install action with grip target metadata", () => {
    const state = createGame({
      seed: "arch-6-runner-resource-install",
      setupMode: "completed",
    });
    const cardId = "runner_resource_test" as CardInstanceId;
    addGripFixture(state, cardId, syntheticCardDefinitionId(cardId));

    expect(
      buildRunnerResourceInstallAction(
        state,
        cardId,
        runnerCardDefinition(cardId, "resource", "Test Resource", 1),
      ),
    ).toMatchObject({
      actionId: "rc.runner_resource_test.runner_resource_test",
      side: "runner",
      type: "install_card",
      label: "Test Resource installieren",
      source: cardId,
      costs: [{ clicks: 1, credits: 1 }],
      payload: { cardId },
      targetRequirements: [
        {
          id: "resourceCard",
          kind: "card",
          side: "runner",
          zoneScope: ["runner.grip"],
          visibility: "known_to_actor",
        },
      ],
      visibility: "public",
    });
  });
});
