import type { CardInstanceId, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { CardCapabilityAuthoritySources } from "../../ability-engine/card-capability-binding";
import { runnerCostPenaltySupportCreditCapacity } from "./runner-payment-support";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getLegalActions,
  toPublicEventForSide,
} from "../../index";
import { toPublicEvent } from "../view/public-event-view";
import {
  apply,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

describe("runner payment support", () => {
  it("uses Chiba's real credit gain before paying the bound program install", () => {
    const chiba = 191;
    const program = 222;
    const initial = toRunnerTurn(
      createGameAfterSetup({
        seed: "native-runner-support-payment",
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            { id: chiba, quantity: 1 },
            { id: program, quantity: 1 },
          ],
        },
      }),
    );
    const bank = installRunnerResourceForTest(initial, chiba);
    initial.cardInstances[bank]!.faceup = false;
    initial.cardInstances[bank]!.rezzed = false;
    const target = moveRunnerCardToGrip(initial, program);
    const price = CARD_DEFINITIONS_BY_ID[program]!.installCost!;
    const startCredits = 1;
    const bankGain = 3;
    initial.runner.credits = startCredits;
    const clicks = initial.runner.clicks;

    const install = getLegalActions(initial, "runner").find(
      (action) =>
        action.type === "install_card" && action.payload?.cardId === target,
    )!;
    const pending = apply(
      initial,
      "runner",
      (action) => action.actionId === install.actionId,
    );
    expect(pending.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: install.actionId,
      amountDue: price,
    });
    const opening = pending.eventLog.at(-1)!;
    expect(opening.privatePayload?.runner?.paymentOriginActionId).toBe(
      install.actionId,
    );
    expect(opening.privatePayload?.corp?.paymentOriginActionId).toBeUndefined();
    expect(
      toPublicEventForSide(opening, "runner").publicPayload
        .runnerCostPenaltySupportOriginalActionId,
    ).toBe(install.actionId);
    expect(
      toPublicEventForSide(opening, "corp").publicPayload,
    ).not.toHaveProperty("runnerCostPenaltySupportOriginalActionId");
    expect(toPublicEvent(opening).publicPayload).not.toHaveProperty(
      "runnerCostPenaltySupportOriginalActionId",
    );
    expect(pending.runner.credits).toBe(startCredits);
    expect(pending.runner.clicks).toBe(clicks);
    const funded = apply(
      pending,
      "runner",
      (action) => action.payload?.cardId === bank,
    );
    expect(funded.runner.credits).toBe(startCredits + bankGain);
    expect(funded.runner.heap).toContain(bank);
    expect(funded.runner.rig.resources).not.toContain(bank);

    const installed = apply(
      funded,
      "runner",
      (action) => action.actionId === install.actionId,
    );
    expect(installed.runner.credits).toBe(startCredits + bankGain - price);
    expect(installed.runner.clicks).toBe(clicks - 1);
    expect(installed.runner.rig.programs).toContain(target);
    expect(installed.runnerCostPenaltySupportWindow).toBeUndefined();
  });

  it("counts only Runner-controlled installed support sources", () => {
    const sourceId = "swiss" as CardInstanceId;
    const state = {
      runner: {
        credits: 0,
        rig: { programs: [], hardware: [], resources: [sourceId] },
      },
      cardInstances: {
        [sourceId]: {
          id: sourceId,
          definitionId: 210,
          owner: "runner",
          controller: "corp",
          tapped: false,
        },
      },
    } as unknown as GameState;

    expect(runnerCostPenaltySupportCreditCapacity(state)).toBe(0);
    state.cardInstances[sourceId]!.controller = "runner";
    expect(runnerCostPenaltySupportCreditCapacity(state)).toBe(2);
  });

  it("uses the exact CardSpec authority without a legacy fallback", () => {
    const sourceId = "swiss" as CardInstanceId;
    const definitionId = 210;
    const state = {
      runner: {
        credits: 0,
        rig: { programs: [], hardware: [], resources: [sourceId] },
      },
      cardInstances: {
        [sourceId]: {
          id: sourceId,
          definitionId,
          owner: "runner",
          controller: "runner",
          tapped: false,
        },
      },
    } as unknown as GameState;
    const canonicalSources = {
      engineCardForDefinitionId: () =>
        ({
          engine: {
            abilities: [
              {
                kind: "activated",
                capabilityKey: "trash_source_gain_two_credits",
                addressability: ["action"],
                timing: "runner_cost_penalty_support",
                costs: [],
                effects: [
                  { kind: "gain_credits", recipient: "runner", amount: 2 },
                ],
              },
            ],
          },
        }) as never,
    } satisfies CardCapabilityAuthoritySources;
    expect(
      runnerCostPenaltySupportCreditCapacity(state, canonicalSources),
    ).toBe(2);

    expect(
      runnerCostPenaltySupportCreditCapacity(state, {
        engineCardForDefinitionId: () => undefined,
      }),
    ).toBe(0);
  });
});
