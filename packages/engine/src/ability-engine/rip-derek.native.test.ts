import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import * as registry from "../card-implementations/registry";
import * as engineCards from "@netgrid/cards/engine";
import { quoteAccessTrashCost } from "./trash-cost-modifiers";
import {
  derekAction as act,
  derekFixture,
  installDerekSources,
} from "../test-fixtures/rip-derek";
import {
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";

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
vi.mock("../card-implementations/registry", async (original) => {
  const actual =
    await original<typeof import("../card-implementations/registry")>();
  return {
    ...actual,
    cardImplementationForDefinitionId: vi.fn(
      actual.cardImplementationForDefinitionId,
    ),
  };
});
const originalImplementation = vi
  .mocked(registry.cardImplementationForDefinitionId)
  .getMockImplementation()!;
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
    originalEngineCard,
  );
  vi.mocked(registry.cardImplementationForDefinitionId).mockImplementation(
    originalImplementation,
  );
});

function quote(state: GameState, targetId: string) {
  const definition =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[targetId]!.definitionId]!;
  return quoteAccessTrashCost(
    state,
    targetId,
    definition,
    definition.trashCost ?? 0,
  );
}

function replay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(state));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
}

function access(state: GameState, serverId: string) {
  state = act(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  for (let step = 0; step < 6; step++) {
    const runner = getLegalActions(state, "runner");
    if (runner.some((a) => a.type === "access_card"))
      return act(state, "runner", (a) => a.type === "access_card");
    if (state.activeSide === "corp")
      state = act(state, "corp", (a) => a.type === "decline_rez");
    else state = act(state, "runner", (a) => a.type === "continue_run");
  }
  throw Error("Derek fixture did not reach native access");
}

function declaredParameters(discount: number, trashPrice = 1) {
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation((id) => {
    const card = originalEngineCard(id);
    return id !== 1258 || !card
      ? card
      : {
          ...card,
          engine: {
            ...card.engine,
            modifiers: card.engine.modifiers!.map((modifier) =>
              modifier.kind === "trash_cost"
                ? { ...modifier, amount: discount }
                : modifier,
            ),
            corpTrashInstalledRunnerSource: {
              ...card.engine.corpTrashInstalledRunnerSource!,
              cost: { clicks: 1, credits: trashPrice },
            },
          },
        };
  });
  vi.mocked(registry.cardImplementationForDefinitionId).mockImplementation(
    (id) => {
      const card = originalImplementation(id);
      return id !== 1258 || !card
        ? card
        : {
            ...card,
            modifiers: card.modifiers!.map((modifier) =>
              modifier.kind === "trash_cost"
                ? { ...modifier, amount: discount }
                : modifier,
            ),
            corpTrashInstalledRunnerSource: {
              ...card.corpTrashInstalledRunnerSource!,
              cost: { clicks: 1, credits: trashPrice },
            },
          };
    },
  );
}

describe("Derek native trash prices and source lifecycle", () => {
  it.each([0, 1, 2])(
    "carries reduction %i through actual install, access quote, payment and replay",
    (discount) => {
      declaredParameters(discount);
      const f = derekFixture();
      const initial = structuredClone(f.state);
      expect(quote(initial, f.targetId).totalCost).toBe(3);
      let state = installDerekSources(f.state, f.sourceIds);
      expect(state.runner.credits).toBe(29);
      expect(state.runner.clicks).toBe(3);
      state = access(state, f.serverId);
      const offer = getLegalActions(state, "runner").find(
        (a) => a.type === "trash_accessed_card",
      )!;
      expect(offer.source).toBe(f.targetId);
      expect(state.run?.accessedCardId).toBe(f.targetId);
      expect(offer.payload).toMatchObject({
        accessTrashBaseCost: 3,
        accessTrashCostModifier: 0 - discount,
        accessTrashTotalCost: 3 - discount,
      });
      expect(offer.costs[0]?.credits).toBe(3 - discount);
      const credits = state.runner.credits;
      state = act(state, "runner", (a) => a.actionId === offer.actionId);
      expect(state.runner.credits).toBe(credits - 3 + discount);
      expect(state.corp.archives).toContain(f.targetId);
      expect(state.cardInstances[f.targetId]?.zone).toEqual({ side: "corp", zone: "archives" });
      replay(initial, state);
    },
  );

  it.each(["hq", "rd"] as const)(
    "discounts stored nodes in %s without exposing them before access",
    (location) => {
      const f = derekFixture({ targetDefinitionId: 25, location, copies: 2 });
      const initial = structuredClone(f.state);
      let state = installDerekSources(f.state, f.sourceIds);
      expect(quote(state, f.targetId)).toMatchObject({
        baseCost: 1,
        modifier: -2,
        totalCost: 0,
      });
      expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
        "Satellite Monitors",
      );
      state = access(state, f.serverId);
      const offer = getLegalActions(state, "runner").find(
        (a) => a.type === "trash_accessed_card",
      )!;
      expect(offer.payload?.accessTrashTotalCost).toBe(0);
      const credits = state.runner.credits;
      state = act(state, "runner", (a) => a.actionId === offer.actionId);
      expect(state.runner.credits).toBe(credits);
      expect(state.corp.archives).toContain(f.targetId);
      replay(initial, state);
    },
  );

  it("keeps Archives trash unavailable despite a discount and never creates credits below zero", () => {
    const f = derekFixture({
      targetDefinitionId: 25,
      location: "archives",
      copies: 2,
    });
    const initial = structuredClone(f.state);
    let state = installDerekSources(f.state, f.sourceIds);
    expect(quote(state, f.targetId).totalCost).toBe(0);
    const credits = state.runner.credits;
    state = act(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "trash_accessed_card",
      ),
    ).toBe(false);
    expect(state.runner.credits).toBe(credits);
    expect(state.corp.archives.filter((id) => id === f.targetId)).toHaveLength(
      1,
    );
    replay(initial, state);
  });

  it("combines the current Corp tax with stacked discounts and drops each source immediately after Corp trash", () => {
    const f = derekFixture({ copies: 2, galveston: true });
    const initial = structuredClone(f.state);
    expect(stateRezzed(f.state, f.regionId!)).toBe(true);
    expect(quote(f.state, f.targetId).totalCost).toBe(5);
    let state = installDerekSources(f.state, f.sourceIds);
    expect(quote(state, f.targetId)).toMatchObject({
      baseCost: 3,
      modifier: 0,
      totalCost: 3,
    });
    state = toCorpTurnFromRunnerMain(state);
    const credits = state.corp.credits,
      clicks = state.corp.clicks;
    expect(state.runner.tags).toBe(0);
    for (const [index, source] of f.sourceIds.entries()) {
      state = act(
        state,
        "corp",
        (a) =>
          a.type === "trigger_ability" &&
          a.source === source &&
          a.payload?.corpAbility === "trash_installed_runner_resource_source",
      );
      expect(state.corp.credits).toBe(credits - index - 1);
      expect(state.corp.clicks).toBe(clicks - index - 1);
      expect(state.runner.heap).toContain(source);
      expect(quote(state, f.targetId).totalCost).toBe(4 + index);
      expect(
        getLegalActions(state, "corp").some(
          (a) =>
            a.source === source &&
            a.payload?.corpAbility === "trash_installed_runner_resource_source",
        ),
      ).toBe(false);
    }
    replay(initial, state);
  });

  it.each([0, 1, 3])(
    "pays the declared Corp removal price %i once, independently of the discount",
    (price) => {
      declaredParameters(2, price);
      const f = derekFixture();
      let state = installDerekSources(f.state, f.sourceIds);
      state = toCorpTurnFromRunnerMain(state);
      state.corp.credits = price;
      const initial = structuredClone(state);
      const offer = getLegalActions(state, "corp").find(
        (a) =>
          a.source === f.sourceIds[0] &&
          a.payload?.corpAbility === "trash_installed_runner_resource_source",
      )!;
      expect(offer.costs).toContainEqual({ clicks: 1, credits: price });
      if (price > 0) {
        const poor = structuredClone(state);
        poor.corp.credits = price - 1;
        const before = hashState(poor);
        expect(applyAction(poor, {
          matchId: poor.matchId, side: "corp", actionId: offer.actionId,
          clientKnownStateVersion: poor.stateVersion,
        }).ok).toBe(false);
        expect(hashState(poor)).toBe(before);
      }
      state = act(state, "corp", (a) => a.actionId === offer.actionId);
      expect(state.corp.credits).toBe(0);
      expect(state.corp.clicks).toBe(initial.corp.clicks - 1);
      expect(state.runner.heap).toContain(f.sourceIds[0]);
      expect(quote(state, f.targetId).totalCost).toBe(3);
      replay(initial, state);
    },
  );

  it.each([false, true])(
    "resolves native protection choice (prevent=%s) without charging the Corp again",
    (prevent) => {
      const f = derekFixture({ protection: true });
      let state = installDerekSources(f.state, f.sourceIds);
      state = act(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === f.protectionId,
      );
      state = toCorpTurnFromRunnerMain(state);
      const initial = structuredClone(state),
        source = f.sourceIds[0]!;
      state = act(
        state,
        "corp",
        (a) =>
          a.source === source &&
          a.payload?.corpAbility === "trash_installed_runner_resource_source",
      );
      expect(state.pendingChoice?.side).toBe("runner");
      expect(state.runner.rig.resources).toContain(source);
      expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
        "Time to Collect",
      );
      const candidate = state.eventModificationWindow!.candidates.find((c) =>
        c.preventedTrashTargetIds?.includes(source),
      )!;
      const choice = prevent
        ? candidate.candidateId
        : state.pendingChoice!.options.find((o) => o.id.includes("pass"))!.id;
      state = applyChoices(state, "runner", [choice]);
      if (prevent && state.pendingChoice?.side === "runner")
        state = applyChoices(state, "runner", [source]);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.rig.resources.includes(source)).toBe(prevent);
      expect(state.runner.heap.includes(source)).toBe(!prevent);
      expect(state.corp.credits).toBe(initial.corp.credits - 1);
      expect(state.corp.clicks).toBe(initial.corp.clicks - 1);
      expect(quote(state, f.targetId).totalCost).toBe(prevent ? 2 : 3);
      replay(initial, state);
    },
  );
});

function stateRezzed(state: GameState, id: string) {
  return state.cardInstances[id]?.rezzed;
}
