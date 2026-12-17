import { afterEach, expect, it, vi } from "vitest";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import * as registry from "../../card-implementations/registry";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { trashCorpInstalledCardToArchives } from "../../game/engine-runtime-internal/runtime-port-bindings";
import {
  hashState,
  applyAction,
  getLegalActions,
  getPlayerView,
  replayEvents,
} from "../../index";
import {
  prepareCentralTax,
  approachAccess,
  accessNext,
  apply,
  toRunnerTurnFromCorpMain,
  SOURCE,
  TARGET,
} from "../../test-fixtures/central-trash-tax";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";

afterEach(() => vi.restoreAllMocks());
const targetBase = CARD_DEFINITIONS_BY_ID[TARGET]!.trashCost!;

const quote = (state: GameState, id: string) => {
  const d = CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!;
  return quoteAccessTrashCost(state, id, d, d.trashCost ?? 0);
};
const combinations = (["installed", "stored_and_installed"] as const).flatMap(
  (targetScope) =>
    [false, true].flatMap((includeSource) =>
      [false, true].map((persistsUntilRunEndIfSourceTrashed) => ({
        targetScope,
        includeSource,
        persistsUntilRunEndIfSourceTrashed,
      })),
    ),
);
it.each(combinations)(
  "keeps independent modifier parameters through payment and source trash: %j",
  (parameters) => {
    const f = prepareCentralTax("hq", { extraCards: [578] });
    const neighbor = moveCorpCardToHq(f.state, 578);
    let state = apply(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === neighbor &&
        a.payload?.serverId === "hq",
    );
    const original = registry.cardImplementationForDefinitionId;
    const impl = original(SOURCE)!;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) =>
        id === SOURCE
          ? {
              ...impl,
              modifiers: impl.modifiers!.map((m) =>
                m.kind === "trash_cost" &&
                m.sourceZone === "corp_root" &&
                m.sameServerAsSource
                  ? { ...m, ...parameters, amount: 3 }
                  : m,
              ),
            }
          : original(id),
    );
    const baseline = structuredClone(state);
    const neighborBase = CARD_DEFINITIONS_BY_ID[578]!.trashCost!;
    expect(quote(state, neighbor).totalCost).toBe(neighborBase + 3);
    expect(quote(state, f.target).totalCost).toBe(
      targetBase + (parameters.targetScope === "installed" ? 0 : 3),
    );
    state = approachAccess(state, "hq");
    state = accessNext(state, f.sources[0]);
    const trash = getLegalActions(state, "runner").find(
      (a) => a.type === "trash_accessed_card",
    )!;
    const price = parameters.includeSource ? 5 : 2;
    expect(trash.costs).toEqual([{ credits: price }]);
    const cash = state.runner.credits;
    state = apply(state, "runner", (a) => a.actionId === trash.actionId);
    expect(state.runner.credits).toBe(cash - price);
    expect(state.run?.trashCostModifierSnapshots?.length ?? 0).toBe(
      parameters.persistsUntilRunEndIfSourceTrashed ? 2 : 0,
    );
    expect(quote(state, neighbor).totalCost).toBe(
      neighborBase + (parameters.persistsUntilRunEndIfSourceTrashed ? 3 : 0),
    );
    const storedBonus =
      parameters.persistsUntilRunEndIfSourceTrashed &&
      parameters.targetScope === "stored_and_installed"
        ? 3
        : 0;
    expect(quote(state, f.target).totalCost).toBe(targetBase + storedBonus);
    while (state.run) {
      if (!state.run.accessedCardId) state = accessNext(state);
      state = apply(state, "runner", (a) => a.type === "decline_trash");
    }
    expect(quote(state, f.target).totalCost).toBe(targetBase);
    const replay = replayEvents(
      baseline,
      state.eventLog.slice(baseline.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("binds a trashed active source to its original fort even during a different run, and rejects stale snapshots", () => {
  const f = prepareCentralTax();
  let state = toRunnerTurnFromCorpMain(f.state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  trashCorpInstalledCardToArchives(state, f.sources[0]!);
  expect(quote(state, f.target).totalCost).toBe(targetBase + 2);
  expect(
    state.run?.trashCostModifierSnapshots?.every((s) => s.serverId === "hq"),
  ).toBe(true);
  state.run!.trashCostModifierSnapshots![0]!.runId++;
  expect(() => quote(state, f.target)).toThrow(
    "trash_cost_snapshot_run_mismatch",
  );
  const inactive = prepareCentralTax();
  const disabled = approachAccess(inactive.state, "hq");
  disabled.cardInstances[inactive.sources[0]!]!.maintenance = true;
  trashCorpInstalledCardToArchives(disabled, inactive.sources[0]!);
  expect(disabled.run?.trashCostModifierSnapshots).toBeUndefined();
  const outside = prepareCentralTax();
  trashCorpInstalledCardToArchives(outside.state, outside.sources[0]!);
  expect(quote(outside.state, outside.target).totalCost).toBe(targetBase);
  expect(outside.state.run).toBeUndefined();
});
it("does not add the modifier to free trash and preserves exact affordability and hidden boundaries", () => {
  const f = prepareCentralTax("hq", { runnerCards: [319], rezzed: false });
  const alternate = structuredClone(f.state);
  alternate.cardInstances[f.sources[0]!]!.definitionId = 652;
  expect(getPlayerView(f.state, "runner")).toEqual(
    getPlayerView(alternate, "runner"),
  );
  let state = apply(
    f.state,
    "corp",
    (a) => a.type === "rez_card" && a.source === f.sources[0],
  );
  state = toRunnerTurnFromCorpMain(state);
  const event = moveRunnerCardToGrip(state, 319);
  const baseline = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === event &&
      a.payload?.serverId === "hq",
  );
  while (state.timingPoint !== "access.resolve_card") {
    if (getLegalActions(state, "corp").some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  state = accessNext(state, f.sources[0]);
  const paid = getLegalActions(state, "runner").find(
    (a) => a.type === "trash_accessed_card",
  )!;
  expect(paid.costs).toEqual([{ credits: 4 }]);
  for (const invalid of ["poor", "side", "stale"] as const) {
    const changed = structuredClone(state);
    if (invalid === "poor") changed.runner.credits = 3;
    const before = hashState(changed);
    expect(
      applyAction(changed, {
        matchId: state.matchId,
        side: invalid === "side" ? "corp" : "runner",
        actionId: paid.actionId,
        clientKnownStateVersion:
          state.stateVersion - (invalid === "stale" ? 1 : 0),
      }).ok,
    ).toBe(false);
    expect(hashState(changed)).toBe(before);
  }
  state = apply(state, "runner", (a) => a.actionId === paid.actionId);
  state = accessNext(state);
  const free = getLegalActions(state, "runner").find(
    (a) => a.type === "trash_accessed_card",
  )!;
  expect(free.costs).toEqual([]);
  expect(free.payload).toMatchObject({
    freeAccessTrash: true,
    accessTrashCostOverride: 0,
  });
  const cash = state.runner.credits;
  state = apply(state, "runner", (a) => a.actionId === free.actionId);
  expect(state.runner.credits).toBe(cash);
  const replay = replayEvents(
    baseline,
    state.eventLog.slice(baseline.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
