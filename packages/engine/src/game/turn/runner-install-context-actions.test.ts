import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  ServerId,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import {
  buildRunnerAgendaPointInstallAction,
  buildRunnerSelectedServerInstallAction,
} from "./runner-install-context-actions";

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

describe("runner install context action builders", () => {
  it("builds the stable agenda-point install action without mutating state", () => {
    const state = createGame({
      seed: "arch-11-runner-agenda-point-install",
      setupMode: "completed",
    });
    const cardId = "runner_agenda_point_hardware" as CardInstanceId;
    addGripFixture(state, cardId, syntheticCardDefinitionId(cardId));
    const spentAgendaCardId = "runner_scored_agenda" as CardInstanceId;

    const before = structuredClone(state);
    const action = buildRunnerAgendaPointInstallAction(state, {
      cardId,
      definition: runnerCardDefinition(
        cardId,
        "hardware",
        "Agenda Cost Hardware",
        3,
      ),
      installAgendaPointCost: 1,
      spentAgendaCardId,
      targetRequirementId: "hardwareCard",
      sourceZone: "runner.grip",
    });

    expect(action).toMatchObject({
      actionId: "rc.runner_agenda_point_hardware.runner_agenda_point_hardware",
      side: "runner",
      type: "install_card",
      label: "Agenda Cost Hardware installieren",
      source: cardId,
      costs: [{ clicks: 1, credits: 3 }],
      payload: {
        cardId,
        installAgendaPointCost: 1,
        spentAgendaCardId,
        installCostReason: "card_implementation_agenda_point_cost",
      },
      targetRequirements: [
        {
          id: "hardwareCard",
          kind: "card",
          side: "runner",
          zoneScope: ["runner.grip"],
          visibility: "known_to_actor",
        },
      ],
      visibility: "public",
    });
    expect(state).toEqual(before);
  });

  it("builds the stable selected-server install action without mutating state", () => {
    const state = createGame({
      seed: "arch-11-runner-selected-server-install",
      setupMode: "completed",
    });
    const cardId = "runner_data_fort_resource" as CardInstanceId;
    addGripFixture(state, cardId, syntheticCardDefinitionId(cardId));

    const before = structuredClone(state);
    const action = buildRunnerSelectedServerInstallAction(state, {
      cardId,
      definition: runnerCardDefinition(
        cardId,
        "resource",
        "Data Fort Resource",
        2,
      ),
      selectedServerId: "rd" as Exclude<ServerId, "new_remote">,
      selectedServerLabel: "R&D",
    });

    expect(action).toMatchObject({
      actionId: "rc.runner_data_fort_resource.rd.runner_data_fort_resource",
      side: "runner",
      type: "install_card",
      label: "Data Fort Resource auf R&D ausrichten",
      source: cardId,
      costs: [{ clicks: 1, credits: 2 }],
      payload: {
        cardId,
        selectedServerId: "rd",
        selectedServerLabel: "R&D",
      },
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
    expect(state).toEqual(before);
  });
});
