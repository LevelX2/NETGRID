import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c44_hourglass.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  fixture,
  apply,
  offer,
  openModes,
  choose,
  assertReplay,
  repairTurn,
} from "./fixture";

it("registers the approved bilingual Hourglass with its reserved printing and two subroutines", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(getPublicCardView(705)?.title).toBe("Hourglass");
  expect(cardSpec.text.localizations.de.title).toBe("Sanduhr");
  expect(cardSpec.engine.characteristics.numeric.rezCost).toBe(5);
  expect(cardSpec.engine.characteristics.strength).toEqual({
    kind: "fixed",
    value: 4,
  });
  expect(cardSpec.engine.printedSubroutines).toHaveLength(2);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c44",
    collectorNumber: "MW-C44",
    rarity: "uncommon",
  });
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-14ec1dd4-cb6e-44ef-b62f-91e752949af8:0ca8990472485eac2ba5e9be2238f47713036c56f163a176859709cbd3061342",
  );
});

it.each([
  [3, 5],
  [1, 1],
  [0, 0],
] as const)(
  "resolves action loss at %s clicks before the normal mode costs up to two of %s credits",
  (clicks, credits) => {
    const f = fixture(clicks, { runnerCredits: credits });
    const modes = openModes(f.state);
    expect(modes.runner.clicks).toBe(Math.max(0, clicks - 1));
    expect(modes.runner.credits).toBe(credits);
    expect(modes.run?.resolvedSubroutineIndexes).toEqual([0]);
    expect(modes.pendingChoice?.side).toBe("corp");
    expect(modes.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
      "maintenance",
      "normal",
    ]);
    expect(getPlayerView(modes, "runner").pendingChoice).toBeUndefined();
    const quote = getPlayerView(modes, "corp").pendingChoice!.options.find(
      (o) => o.id === "normal",
    )!.subroutineModeQuote!;
    expect(quote).toMatchObject({
      subroutineIndex: 1,
      subroutine: { type: "runner_lose_credits", amount: 2 },
    });
    const beforeFlags = structuredClone(modes.runnerTurnFlags);
    const state = choose(modes, "normal");
    expect(state.runner.clicks).toBe(Math.max(0, clicks - 1));
    expect(state.runnerTurnFlags).toEqual(beforeFlags);
    expect(state.run?.runId).toBe(modes.run?.runId);
    expect(state.run?.resolvedSubroutineIndexes).toEqual([0, 1]);
    expect(state.runner.credits).toBe(Math.max(0, credits - 2));
    expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
    expect(modes.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({
        sourceDefinitionId: 705,
        subroutineType: "runner_lose_actions",
        amount: Math.min(1, clicks),
      }),
    );
    expect(state.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({
        sourceDefinitionId: 705,
        subroutineType: "runner_lose_credits",
        amount: Math.min(2, credits),
      }),
    );
    assertReplay(f.before, state);
  },
);

it("breaks both printed routines and prevents both modes", () => {
  const f = fixture(2, { breaker: true });
  let state = apply(f.state, offer(f.state, "runner", "pump_breaker"));
  state = apply(
    state,
    offer(
      state,
      "runner",
      "break_subroutine",
      (a) => a.payload?.subroutineIndex === 0,
    ),
  );
  state = apply(
    state,
    offer(
      state,
      "runner",
      "break_subroutine",
      (a) => a.payload?.subroutineIndex === 1,
    ),
  );
  expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  state = apply(state, offer(state, "runner", "continue_run"));
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.clicks).toBe(2);
  expect(state.run).toBeDefined();
  expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
  assertReplay(f.before, state);
});

it("pays overload once and ends the run without charging credits or offering escape payment", () => {
  const f = fixture(0);
  const state = choose(openModes(f.state), "maintenance");
  expect(state.run).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.clicks).toBe(0);
  expect(state.runner.credits).toBe(f.state.runner.credits);
  expect(state.corp.credits).toBe(f.state.corp.credits);
  expect(state.cardInstances[f.source]).toMatchObject({
    maintenance: true,
    rezzed: true,
    zone: { zone: "serverIce" },
  });
  expect(state.corp.servers.find(s => s.id === "hq")!.ice).toContain(f.source);
  expect(
    getPlayerView(state, "runner")
      .servers.find((s) => s.id === "hq")!
      .ice.find((c) => c.instanceId === publicInstallationOf(state, f.source))!.effectiveRunQuote
      ?.subroutines,
  ).toEqual([]);
  assertReplay(f.before, state);
});

it.each([false, true])(
  "maintains for one action and two credits, preserving derez %s and other counters",
  (derez) => {
    const f = fixture();
    let state = choose(openModes(f.state), "maintenance");
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "repair_card"),
    ).toBe(false);
    state = repairTurn(state);
    state.cardInstances[f.source]!.counters = { strain: 1, virus: 2 };
    if (derez) state.cardInstances[f.source]!.rezzed = false;
    const repair = offer(
      state,
      "corp",
      "repair_card",
      (a) => a.source === f.source,
    );
    expect(repair.costs).toEqual([{ clicks: 1, credits: 2 }]);
    for (const resource of ["clicks", "credits"] as const) {
      const poor = structuredClone(state);
      poor.corp[resource] = 0;
      const hash = hashState(poor);
      expect(
        applyAction(poor, {
          matchId: poor.matchId,
          side: "corp",
          actionId: repair.actionId,
          clientKnownStateVersion: poor.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(poor)).toBe(hash);
    }
    const after = apply(state, repair);
    expect(after.cardInstances[f.source]!.maintenance).toBeUndefined();
    expect(after.cardInstances[f.source]!.rezzed).toBe(!derez);
    expect(after.cardInstances[f.source]!.counters).toEqual(
      state.cardInstances[f.source]!.counters,
    );
    expect(after.corp.clicks).toBe(state.corp.clicks - 1);
    expect(after.corp.credits).toBe(state.corp.credits - 2);
    assertReplay(state, after);
  },
);

it("rejects stale, wrong-side and altered source choices before paying anything", () => {
  const f = fixture();
  const state = openModes(f.state);
  const action = offer(state, "corp", "resolve_choice");
  const player = {
    matchId: state.matchId,
    side: "corp" as const,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["maintenance"],
    },
  };
  for (const invalid of [
    { ...player, side: "runner" as const },
    { ...player, clientKnownStateVersion: state.stateVersion - 1 },
  ]) {
    const hash = hashState(state);
    expect(applyAction(state, invalid).ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  }
  for (const drift of ["derez", "maintenance", "broken"] as const) {
    const changed = structuredClone(state);
    if (drift === "derez") changed.cardInstances[f.source]!.rezzed = false;
    if (drift === "maintenance")
      changed.cardInstances[f.source]!.maintenance = true;
    if (drift === "broken") changed.run!.brokenSubroutineIndexes = [1];
    const hash = hashState(changed);
    expect(applyAction(changed, player).ok).toBe(false);
    expect(hashState(changed)).toBe(hash);
  }
});

it("keeps a completed run end across an overload-income replacement without repeating the effect", () => {
  const f = fixture(1, { reward: true, investment: true });
  let state = choose(openModes(f.state), "maintenance");
  expect(state.run).toBeUndefined();
  expect(state.pendingChoice).toBeDefined();
  const choice = state.pendingChoice!;
  const decline = choice.options.find((o) => o.value === 0);
  expect(decline).toBeDefined();
  state = choose(state, decline!.id);
  expect(state.run).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.credits).toBe(f.state.corp.credits + 2);
  expect(state.runner.clicks).toBe(0);
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  assertReplay(f.before, state);
});
