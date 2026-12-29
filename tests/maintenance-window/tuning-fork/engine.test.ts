import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r41_tuning-fork.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  PlayerAction,
} from "../../../packages/shared/src/index";
import {
  TUNING_FORK,
  fixture,
  runnerStart,
  offer,
  apply,
  breakOffer,
  assertReplay,
} from "./fixture";

it("registers the bound bilingual Common printing and installs for three credits and one MU", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  const view = getPublicCardView(TUNING_FORK)!;
  expect(view.localizations?.en).toMatchObject({
    title: "Tuning Fork",
    rulesText: cardSpec.text.rulesText,
  });
  expect(view.localizations?.de).toMatchObject(cardSpec.text.localizations.de);
  expect(cardSpec.printings).toEqual([
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r41",
      setId: "maintenance-window",
      collectorNumber: "MW-R41",
      rarity: "common",
    },
  ]);
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-889b2171-ef4b-45a1-be3d-1fcebfb54354:fbe46d44c3e55ffff81c0da79fb572e2afee279e5d3f292cb7ccb7795c845b1c",
  );
  const before = runnerStart();
  const after = apply(
    before,
    offer(
      before,
      "install_card",
      (a) => before.cardInstances[a.source]?.definitionId === TUNING_FORK,
    ),
  );
  expect(after.runner.credits).toBe(before.runner.credits - 3);
  expect(after.runner.clicks).toBe(before.runner.clicks - 1);
  expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed + 1);
  expect(JSON.stringify(getPlayerView(before, "corp"))).not.toMatch(
    /Tuning Fork|Stimmgabel/,
  );
  assertReplay(before, after);
});

it.each([1, 2])(
  "breaks %s chosen subroutines for one shared credit",
  (count) => {
    const f = fixture();
    f.state = apply(f.state, offer(f.state, "pump_breaker"));
    const options = getLegalActions(f.state, "runner").filter(
      (a) => a.type === "break_subroutine",
    );
    expect(options.map((a) => a.subroutineIndexes).sort()).toEqual([
      [0],
      [0, 1],
      [1],
    ]);
    expect(options.every((a) => a.costs[0]?.credits === 1)).toBe(true);
    const action =
      count === 1
        ? options.find((a) => a.subroutineIndexes?.[0] === 1)!
        : breakOffer(f.state, 2);
    const after = apply(f.state, action);
    expect(after.runner.credits).toBe(f.state.runner.credits - 1);
    expect(after.runner.clicks).toBe(f.state.runner.clicks);
    expect(after.run?.brokenSubroutineIndexes).toEqual(
      action.subroutineIndexes,
    );
    expect(
      getLegalActions(after, "runner")
        .filter((a) => a.type === "break_subroutine")
        .every((a) =>
          a.subroutineIndexes!.every(
            (i) => !action.subroutineIndexes!.includes(i),
          ),
        ),
    ).toBe(true);
    assertReplay(f.beforeRun, after);
  },
);

it("requires two payments for three subroutines and permits another activation", () => {
  const f = fixture(442);
  f.state = apply(f.state, offer(f.state, "pump_breaker"));
  const options = getLegalActions(f.state, "runner").filter(
    (a) => a.type === "break_subroutine",
  );
  expect(
    options.every(
      (a) =>
        a.subroutineIndexes!.length >= 1 && a.subroutineIndexes!.length <= 2,
    ),
  ).toBe(true);
  let state = apply(f.state, breakOffer(f.state, 2));
  expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  state = apply(state, breakOffer(state, 1));
  expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1, 2]);
  expect(state.runner.credits).toBe(f.state.runner.credits - 2);
  state = apply(state, offer(state, "continue_run"));
  expect(state.run).toBeDefined();
  assertReplay(f.beforeRun, state);
});

it("pays seven credits against strength five, isolates copies and clears pumps before re-encounter", () => {
  const f = fixture(17, 2);
  let state = f.state;
  const pump = () => offer(state, "pump_breaker", (a) => a.source === f.source);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "break_subroutine"),
  ).toBe(false);
  state = apply(state, pump());
  expect(state.cardInstances[f.source]!.strengthModifier).toBe(1);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "break_subroutine"),
  ).toBe(false);
  state = apply(state, pump());
  expect(state.cardInstances[f.source]!.strengthModifier).toBe(2);
  state = apply(state, pump());
  expect(state.cardInstances[f.source]!.strengthModifier).toBe(3);
  const other = state.runner.rig.programs.find((id) => id !== f.source)!;
  expect(state.cardInstances[other]!.strengthModifier).toBe(0);
  state = apply(state, breakOffer(state, 2));
  expect(state.runner.credits).toBe(f.state.runner.credits - 7);
  state = apply(state, offer(state, "continue_run"));
  expect(state.cardInstances[f.source]!.strengthModifier).toBe(0);
  state = apply(state, offer(state, "jack_out"));
  state = apply(
    state,
    offer(state, "start_run", (a) => a.payload?.serverId === "rd"),
  );
  expect(state.run?.phase).toBe("encounter_ice");
  expect(state.cardInstances[f.source]!.strengthModifier).toBe(0);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "break_subroutine"),
  ).toBe(false);
  assertReplay(f.beforeRun, state);
});

it.each(["fully_broken", "unbreakable"] as const)(
  "keeps strength activation independent from break availability: %s",
  (condition) => {
    const f = fixture();
    f.state = apply(f.state, offer(f.state, "pump_breaker"));
    let state =
      condition === "fully_broken"
        ? apply(f.state, breakOffer(f.state, 2))
        : f.state;
    if (condition === "unbreakable") state.run!.noBreakSubroutinesActive = true;
    const before = structuredClone(state);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    state = apply(state, offer(state, "pump_breaker"));
    expect(state.cardInstances[f.source]!.strengthModifier).toBe(2);
    expect(state.runner.credits).toBe(before.runner.credits - 2);
    assertReplay(before, state);
  },
);

it("clears paid strength when an unbroken subroutine ends the run", () => {
  const f = fixture(17);
  let state = apply(f.state, offer(f.state, "pump_breaker"));
  state = apply(state, offer(state, "continue_run"));
  expect(state.run).toBeUndefined();
  expect(state.cardInstances[f.source]!.strengthModifier).toBe(0);
  assertReplay(f.beforeRun, state);
});

it.each([449, 461])(
  "cannot break off-type ICE %s while retaining the ordinary pump window",
  (ice) => {
    const f = fixture(ice);
    const state = apply(f.state, offer(f.state, "pump_breaker"));
    expect(state.cardInstances[f.source]!.strengthModifier).toBe(1);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    assertReplay(f.beforeRun, state);
  },
);

it("revalidates strength, credits, side, timing, indexes and state version without partial effects", () => {
  const f = fixture();
  f.state = apply(f.state, offer(f.state, "pump_breaker"));
  const action = breakOffer(f.state, 2);
  const reject = (state: GameState, overrides: Partial<PlayerAction> = {}) => {
    const hash = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...overrides,
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(hash);
  };
  reject(f.state, { side: "corp" });
  reject(f.state, { clientKnownStateVersion: f.state.stateVersion - 1 });
  for (const indexes of ["", "0,0", "0,1,2", "9"]) {
    const forgedId = action.actionId.replace(".0,1.", `.${indexes}.`);
    expect(forgedId).not.toBe(action.actionId);
    reject(f.state, { actionId: forgedId });
  }
  const poor = structuredClone(f.state);
  poor.runner.credits = 0;
  reject(poor);
  const strongerIce = structuredClone(f.state);
  strongerIce.cardInstances[f.target]!.strengthModifier = 1;
  reject(strongerIce);
  const broken = apply(f.state, breakOffer(f.state, 1));
  reject(broken);
  const ended = apply(f.state, offer(f.state, "continue_run"));
  expect(ended.run).toBeUndefined();
  reject(ended);
});
