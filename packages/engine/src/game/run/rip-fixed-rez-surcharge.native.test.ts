import { afterEach, describe, expect, it, vi } from "vitest";
import { cardSpec as rack } from "../../../../cards/src/specs/maintenance-window/mw_c16_reserve-substation.card-spec";
import type { GameState } from "@netgrid/shared";
import * as engineCards from "@netgrid/cards/engine";
import * as registry from "../../card-implementations/registry";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../payment/corp-rez-cost";
import {
  fixedRezSurchargeAction as act,
  fixedRezSurchargeFixture,
  startFixedRezSurchargeRun,
} from "../../test-fixtures/rip-fixed-rez-surcharge.test-support";

vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    engineCardByDefinitionId: vi.fn(actual.engineCardByDefinitionId),
  };
});
const originalEngineCard = vi
  .mocked(engineCards.engineCardByDefinitionId)
  .getMockImplementation()!;
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
    originalEngineCard,
  );
});

function fixedAmount(amount: number) {
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation((id) => {
    const card = originalEngineCard(id);
    return id !== 1199 || !card
      ? card
      : {
          ...card,
          engine: {
            ...card.engine,
            abilities: card.engine.abilities!.map((ability) => ({
              ...ability,
              effects: ability.effects.map((effect) =>
                effect.kind === "make_run"
                  ? {
                      ...effect,
                      corpRezCostSurcharge: { kind: "fixed" as const, amount },
                    }
                  : effect,
              ),
            })),
          },
        };
  });
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const implementation = original(id);
      return id !== 1199 || !implementation?.abilities
        ? implementation
        : {
            ...implementation,
            abilities: implementation.abilities.map((ability) => ({
              ...ability,
              effects: ability.effects.map((effect) =>
                effect.kind === "make_run"
                  ? {
                      ...effect,
                      corpRezCostSurcharge: { kind: "fixed" as const, amount },
                    }
                  : effect,
              ),
            })),
          };
    },
  );
}

function expectReplay(initial: GameState, state: GameState) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
}

describe("Data Fort Technical Readouts native run surcharge", () => {
  it.each([0, 1, 3])(
    "carries fixed amount %s from the normal play offer through both views, payment and replay",
    (amount) => {
      fixedAmount(amount);
      const f = fixedRezSurchargeFixture();
      const initial = structuredClone(f.state);
      const offer = getLegalActions(initial, "runner").find(
        (a) =>
          a.type === "play_event" &&
          a.source === f.sourceId &&
          a.payload?.serverId === "rd",
      )!;
      expect(offer.costs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ clicks: 1, credits: 5 }),
        ]),
      );
      expect(offer.payload).toMatchObject({
        corpRezCostSurchargeKind: "fixed",
        corpRezCostSurchargeAmount: amount,
      });
      let state = startFixedRezSurchargeRun(f.state, f.sourceId);
      expect(state.runner.credits).toBe(initial.runner.credits - 5);
      expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
      expect(state.runner.heap).toContain(f.sourceId);
      expect(state.run?.corpRezCostSurcharge).toEqual({
        kind: "fixed",
        amount,
        sourceDefinitionId: 1199,
      });
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        expect(view.run?.corpRezCostSurcharge).toEqual(
          state.run!.corpRezCostSurcharge,
        );
        expect(view.publicEvents.at(-1)?.publicPayload).toMatchObject({
          corpRezCostSurchargeKind: "fixed",
          corpRezCostSurchargeAmount: amount,
          corpRezCostSurchargeSourceDefinitionId: 1199,
        });
      }
      // The effect's scope is all ICE during the run, including another fort.
      expect(quoteCorpRezCost(state, f.iceId).finalCredits).toBe(1 + amount);
      expect(quoteCorpRezCost(state, f.offTargetIceId).finalCredits).toBe(
        2 + amount,
      );
      const rez = getLegalActions(state, "corp").find(
        (a) => a.type === "rez_ice" && a.source === f.iceId,
      )!;
      expect(state.run?.attackedServerId).toBe("rd");
      expect(state.run?.approachedIceId).toBe(f.iceId);
      expect(rez.costs[0]?.credits).toBe(1 + amount);
      expect(state.corp.credits).toBe(initial.corp.credits);
      expect(state.cardInstances[f.iceId]?.rezzed).toBe(false);
      state = act(state, "corp", (a) => a.actionId === rez.actionId);
      expect(state.corp.credits).toBe(initial.corp.credits - 1 - amount);
      for (const side of ["runner", "corp"] as const) {
        const payload = getPlayerView(state, side).publicEvents.at(
          -1,
        )!.publicPayload;
        if (amount > 0)
          expect(payload).toMatchObject({
            corpRezCostSurchargeAmount: amount,
            corpRezCostSurchargeSourceDefinitionId: 1199,
            rezCostPaid: 1 + amount,
          });
        else expect(payload.corpRezCostSurchargeAmount).toBeUndefined();
      }
      state = act(state, "runner", (a) => a.type === "continue_run");
      expect(state.run).toBeUndefined();
      expect(quoteCorpRezCost(state, f.offTargetIceId).finalCredits).toBe(2);
      state = act(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      );
      expect(state.run?.corpRezCostSurcharge).toBeUndefined();
      expect(
        getLegalActions(state, "corp").find(
          (a) => a.type === "rez_ice" && a.source === f.offTargetIceId,
        )?.costs[0]?.credits,
      ).toBe(2);
      expectReplay(initial, state);
    },
  );

  it.each([0, 1])(
    "requires the extra bit even for printed rez zero with Corp credits %s",
    (credits) => {
      const f = fixedRezSurchargeFixture({
        iceDefinitionId: 456,
        corpCredits: credits,
      });
      const initial = structuredClone(f.state);
      let state = startFixedRezSurchargeRun(f.state, f.sourceId);
      expect(quoteCorpRezCost(state, f.iceId).finalCredits).toBe(1);
      const rez = getLegalActions(state, "corp").find(
        (a) => a.type === "rez_ice" && a.source === f.iceId,
      );
      expect(Boolean(rez)).toBe(credits === 1);
      if (rez) {
        state = act(state, "corp", (a) => a.actionId === rez.actionId);
        expect(state.corp.credits).toBe(0);
        expect(state.cardInstances[f.iceId]?.rezzed).toBe(true);
      }
      expectReplay(initial, state);
    },
  );

  it("keeps root rezzing unchanged and adds the tax after Olivia Salazar's half-price base", () => {
    const f = fixedRezSurchargeFixture({
      iceDefinitionId: 462,
      rootDefinitionId: 575,
    });
    const initial = structuredClone(f.state);
    let state = startFixedRezSurchargeRun(f.state, f.sourceId);
    expect(quoteCorpRootRezCost(state, f.rootId!).finalCredits).toBe(0);
    expect(quoteCorpRezCost(state, f.rootId!).finalCredits).toBe(0);
    state = act(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === f.rootId,
    );
    expect(state.corp.credits).toBe(initial.corp.credits);
    const rez = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "rez_ice" &&
        a.payload?.discountedRezSourceCardId === f.rootId,
    )!;
    expect(rez.costs[0]?.credits).toBe(3);
    expect(rez.payload).toMatchObject({
      discountedRezCostBase: 5,
      corpRezCostSurchargeAmount: 1,
      rezCostPaid: 3,
    });
    state = act(state, "corp", (a) => a.actionId === rez.actionId);
    expect(state.corp.credits).toBe(initial.corp.credits - 3);
    state = act(state, "runner", (a) => a.type === "continue_run");
    expect(state.run).toBeUndefined();
    expect(state.cardInstances[f.iceId]?.rezzed).toBe(false);
    expectReplay(initial, state);
  });

  it("adds the surcharge after a same-fort subtype discount reaches zero, without discounting other forts", () => {
    const f = fixedRezSurchargeFixture({ rootDefinitionId: 572 });
    expect(f.state.cardInstances[f.rootId!]?.rezzed).toBe(true);
    const initial = structuredClone(f.state);
    let state = startFixedRezSurchargeRun(f.state, f.sourceId);
    expect(quoteCorpRezCost(state, f.iceId).finalCredits).toBe(1);
    expect(quoteCorpRezCost(state, f.offTargetIceId).finalCredits).toBe(3);
    state = act(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.iceId,
    );
    expect(state.corp.credits).toBe(initial.corp.credits - 1);
    expectReplay(initial, state);
  });

  it("preserves variable additional rez credits alongside the fixed surcharge", () => {
    const f = fixedRezSurchargeFixture({ iceDefinitionId: 78 });
    const initial = structuredClone(f.state);
    let state = startFixedRezSurchargeRun(f.state, f.sourceId);
    const rez = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "rez_ice" &&
        a.source === f.iceId &&
        a.payload?.variableRezAdditionalCost === 3,
    )!;
    expect(rez.costs[0]?.credits).toBe(10);
    expect(rez.payload).toMatchObject({
      corpRezCostSurchargeAmount: 1,
      variableRezAdditionalCost: 3,
      rezCostPaid: 10,
    });
    state = act(state, "corp", (a) => a.actionId === rez.actionId);
    expect(state.corp.credits).toBe(initial.corp.credits - 10);
    expectReplay(initial, state);
  });

  it("leaves Node rez unchanged and includes the surcharge in a real hosted-credit payment and its public completion", () => {
    const price = rack.engine.characteristics.numeric.rezCost;
    const hosted = rack.engine.lifecycle.on_rez[0]!.amount;
    const f = fixedRezSurchargeFixture({
      rootDefinitionId: 657,
      rootServerId: "new_remote",
      corpCredits: price,
    });
    const initial = structuredClone(f.state);
    let state = startFixedRezSurchargeRun(f.state, f.sourceId);
    expect(quoteCorpRootRezCost(state, f.rootId!).finalCredits).toBe(price);
    state = act(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === f.rootId,
    );
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[f.rootId!]?.counters?.bit).toBe(hosted);
    state = act(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.iceId,
    );
    expect(state.pendingChoice?.corpIceRezPayment?.creditCost).toBe(2);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const choice = getLegalActions(state, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: choice.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [`ice_rez_credit:${f.rootId!}`],
        selectedOptionAmounts: [2],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[f.rootId!]?.counters?.bit).toBe(hosted - 2);
    expect(state.cardInstances[f.iceId]?.rezzed).toBe(true);
    for (const side of ["runner", "corp"] as const)
      expect(
        getPlayerView(state, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({
        corpRezCostSurchargeAmount: 1,
        corpRezCostSurchargeSourceDefinitionId: 1199,
        rezCostPaid: 2,
        corpIceRezHostedCreditsPaid: 2,
      });
    expectReplay(initial, state);
  });

  it("keeps the existing explicit free-rez contract distinct from printed rez zero", () => {
    const f = fixedRezSurchargeFixture({ iceDefinitionId: 456 });
    const state = startFixedRezSurchargeRun(f.state, f.sourceId);
    expect(quoteCorpRezCost(state, f.iceId).finalCredits).toBe(1);
    const waived = quoteCorpRezCost(state, f.iceId, {
      waiveBaseCreditCost: true,
    });
    expect(waived.finalCredits).toBe(0);
    expect(waived.publicPayload.corpRezCostSurchargeAmount).toBeUndefined();
  });
});
