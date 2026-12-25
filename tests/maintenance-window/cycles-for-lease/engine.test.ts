import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import {
  getPlayerView,
  validateGameState,
} from "../../../packages/engine/src/index";
import { hashStateSnapshot } from "../../../packages/engine/src/state-hash";
import { sourceFortHadNoSuccessfulRunLastRunnerTurn } from "../../../packages/engine/src/mechanics/runner-turn-run-history";
import {
  cleanupEmptyRemotes,
  removeFromAllZones,
  createRemote,
} from "../../../packages/engine/src/game/state/zone-mutation";
import { addCardCounter, cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c45_cycles-for-lease.card-spec";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  fixture,
  runnerTurn,
  endRunnerTurn,
  nextRunnerTurn,
  run,
  rez,
  apply,
  offer,
  choose,
  assertReplay,
} from "./fixture";

it("binds the approved normal CardSpec and never pays on rez or before the first Runner turn", () => {
  expect(cardSpec.identity.cardDefinitionId).toBe(CARD);
  expect(cardSpec.engine.characteristics.subtypes).toEqual(["transactions"]);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c45",
    collectorNumber: "MW-C45",
    rarity: "common",
  });
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d3ed16c0-d271-4aca-802f-32c50d9259a1:bee1542a94c9792481f0b7355520584acbdf32abac6d7571fef5b6e66919b9e5",
  );
  const f = fixture([CARD], false);
  const after = rez(f.state, f.sources[0]!);
  expect(after.corp.credits).toBe(f.state.corp.credits - 2);
  expect(after.runnerTurnRunHistory).toEqual({ current: null, previous: null });
  expect(sourceFortHadNoSuccessfulRunLastRunnerTurn(after, f.sources[0])).toBe(
    false,
  );
  assertReplay(f.state, after);
});

it.each(["none", "elsewhere", "local", "abort"] as const)(
  "banks at the actual Runner start, clears only on local success (%s), then pays and refreshes",
  (mode) => {
    const f = fixture();
    const before = runnerTurn(f.state);
    expect(cardCounter(before, f.sources[0]!, "bit")).toBe(2);
    expect(before.corp.credits).toBe(f.state.corp.credits);
    if (mode === "abort") putCorpIceOnServer(before, f.servers[0]!, 449);
    let state = before;
    if (mode !== "none")
      state = run(
        state,
        mode === "elsewhere" ? "archives" : f.servers[0]!,
        mode === "abort",
      );
    const credits = state.corp.credits;
    expect(cardCounter(state, f.sources[0]!, "bit")).toBe(mode === "local" ? 0 : 2);
    state = endRunnerTurn(state);
    expect(cardCounter(state, f.sources[0]!, "bit")).toBe(0);
    expect(state.corp.credits).toBe(credits + (mode === "local" ? 0 : 2));
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runnerTurnRunHistory.previous).toEqual(
      mode === "local"
        ? [f.servers[0]]
        : mode === "elsewhere"
          ? ["archives"]
          : [],
    );
    const effects = state.eventLog.at(-1)!.publicPayload.resolvedEffects ?? [];
    expect(effects.filter((e) => e.sourceDefinitionId === CARD)).toHaveLength(
      mode === "local" ? 0 : 1,
    );
    const restored = JSON.parse(JSON.stringify(state)) as typeof state;
    expect(hashStateSnapshot(restored)).toBe(hashStateSnapshot(state));
    expect(getPlayerView(restored, "corp")).toEqual(
      getPlayerView(state, "corp"),
    );
    expect(
      hashStateSnapshot({
        ...state,
        runnerTurnRunHistory: { current: null, previous: null },
      }),
    ).not.toBe(hashStateSnapshot(state));
    state = endRunnerTurn(nextRunnerTurn(restored));
    expect(state.corp.credits).toBe(credits + (mode === "local" ? 2 : 4));
    assertReplay(before, state);
  },
);

it("does not retroactively fund a mid-turn rez and pays nothing while inactive", () => {
  const f = fixture([CARD], false);
  const before = runnerTurn(f.state);
  let state = rez(before, f.sources[0]!);
  expect(cardCounter(state, f.sources[0]!, "bit")).toBe(0);
  const credits = state.corp.credits;
  state = endRunnerTurn(state);
  expect(state.corp.credits).toBe(credits);
  assertReplay(before, state);
  for (const inactive of ["unrezzed", "trashed"] as const) {
    const next = nextRunnerTurn(structuredClone(state));
    if (inactive === "unrezzed")
      next.cardInstances[f.sources[0]!]!.rezzed = false;
    else {
      removeFromAllZones(next, f.sources[0]!);
      next.corp.archives.push(f.sources[0]!);
      next.cardInstances[f.sources[0]!]!.zone = {
        side: "corp",
        zone: "archives",
      };
      cleanupEmptyRemotes(next);
    }
    const after = endRunnerTurn(next);
    expect(after.corp.credits).toBe(credits);
    expect(
      after.eventLog.at(-1)!.publicPayload.resolvedEffects,
    ).toBeUndefined();
    assertReplay(next, after);
  }
});

it("clears every credit on only the reached source fort and pays every surviving credit", () => {
  const f = fixture([CARD, CARD]);
  const before = runnerTurn(f.state);
  addCardCounter(before, f.sources[0]!, "bit", 3);
  addCardCounter(before, f.sources[1]!, "bit", 2);
  let state = run(before, f.servers[0]!);
  expect(cardCounter(state, f.sources[0]!, "bit")).toBe(0);
  expect(cardCounter(state, f.sources[1]!, "bit")).toBe(4);
  expect(state.eventLog.slice(before.eventLog.length).some((event) =>
    event.publicPayload.resolvedEffects?.some((effect) => effect.sourceDefinitionId === CARD &&
      effect.counterMutation?.scope.kind === "installed_corp_card" &&
      effect.counterMutation.scope.serverId === f.servers[0] &&
      effect.counterMutation.before === 5 && effect.counterMutation.after === 0),
  )).toBe(true);
  state = endRunnerTurn(state);
  expect(state.corp.credits).toBe(before.corp.credits + 4);
  expect(cardCounter(state, f.sources[1]!, "bit")).toBe(0);
  assertReplay(before, state);
});

it("automatically resolves independent copies once and keeps income outside Investment Firm replacement", () => {
  const f = fixture([CARD, CARD, 541]);
  const before = runnerTurn(f.state);
  const credits = before.corp.credits;
  let state = endRunnerTurn(before);
  expect(state.corp.credits).toBe(credits + 4);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingCorpCreditGainReplacement).toBeUndefined();
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  expect(state.corp.credits).toBe(credits + 4);
  assertReplay(before, state);
});

it.each([2, 3])(
  "automatically pays %i independent copies with distinct public source records",
  (count) => {
    const f = fixture(Array<number>(count).fill(CARD));
    const before = runnerTurn(f.state);
    const after = endRunnerTurn(before);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.corp.credits).toBe(before.corp.credits + 2 * count);
    for (const source of f.sources)
      expect(after.corp.servers.flatMap(server => server.root)).toContain(source);
    for (const side of ["corp", "runner"] as const) {
      const expected = f.sources.map(source => side === "corp" ? source : publicInstallationOf(after, source));
      expect(new Set(expected).size).toBe(count);
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      const incomes = event.publicPayload.resolvedEffects!.filter(
        (effect) =>
          effect.sourceDefinitionId === CARD && effect.kind === "take_hosted_credits",
      );
      expect(incomes).toHaveLength(count);
      expect(
        incomes.map((effect) => effect.sourceCardInstanceId).sort(),
      ).toEqual(expected.sort());
      expect(incomes.every((effect) => effect.amount === 2)).toBe(true);
      expect(event.publicPayload.turnStartOrderOpened).toBeUndefined();
    }
    assertReplay(before, after);
  },
);

it("asks for mixed sources and resumes independent copies after the selected other effect", () => {
  const f = fixture([CARD, CARD, 637]);
  const before = runnerTurn(f.state);
  const opened = endRunnerTurn(before);
  expect(opened.pendingChoice?.options).toHaveLength(3);
  const after = choose(opened, "source_" + f.sources[2]);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.corp.credits).toBe(before.corp.credits + 5);
  expect(
    getPlayerView(after, "runner").publicEvents.at(-1)!.publicPayload
      .turnStartOrderResolved,
  ).toEqual({ side: "corp", stateVersion: opened.stateVersion });
  assertReplay(before, after);
});

it("uses the current source fort and removes a collapsed fort's history before ID reuse", () => {
  const f = fixture([CARD, CARD]);
  let state = run(runnerTurn(f.state), f.servers[0]!);
  state = endRunnerTurn(state);
  expect(sourceFortHadNoSuccessfulRunLastRunnerTurn(state, f.sources[0])).toBe(
    false,
  );
  expect(sourceFortHadNoSuccessfulRunLastRunnerTurn(state, f.sources[1])).toBe(
    true,
  );
  // A bounded location-change fixture verifies the generic source-bound condition.
  const a = state.corp.servers.find((s) => s.id === f.servers[0])!;
  const b = state.corp.servers.find((s) => s.id === f.servers[1])!;
  [a.root, b.root] = [b.root, a.root];
  for (const server of [a, b])
    for (const id of server.root)
      state.cardInstances[id]!.zone = {
        side: "corp",
        zone: "serverRoot",
        serverId: server.id,
      };
  expect(sourceFortHadNoSuccessfulRunLastRunnerTurn(state, f.sources[0])).toBe(
    true,
  );
  expect(sourceFortHadNoSuccessfulRunLastRunnerTurn(state, f.sources[1])).toBe(
    false,
  );
  state.runnerTurnRunHistory.previous = [b.id];
  for (const id of [...b.root]) {
    removeFromAllZones(state, id);
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  cleanupEmptyRemotes(state);
  expect(createRemote(state).id).toBe(b.id);
  expect(state.runnerTurnRunHistory.previous).toEqual([]);
  expect(validateGameState(state).ok).toBe(true);
});

it("does not grant missed turn income when rezzed after the start window", () => {
  const f = fixture([CARD], false);
  const before = runnerTurn(f.state);
  let state = endRunnerTurn(before);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const credits = state.corp.credits;
  state = rez(state, f.sources[0]!);
  expect(state.corp.credits).toBe(credits - 2);
  expect(sourceFortHadNoSuccessfulRunLastRunnerTurn(state, f.sources[0])).toBe(
    true,
  );
  assertReplay(before, state);
});

it("keeps unrezzed sources private and rejects missing history instead of granting income", () => {
  const f = fixture([CARD], false);
  const before = runnerTurn(f.state);
  const after = endRunnerTurn(before);
  const view = getPlayerView(after, "runner");
  expect(JSON.stringify(view.publicEvents.at(-1))).not.toContain(
    "Cycles for Lease",
  );
  expect(view).not.toHaveProperty("runnerTurnRunHistory");
  const corrupt = structuredClone(after);
  Reflect.deleteProperty(corrupt, "runnerTurnRunHistory");
  expect(validateGameState(corrupt).ok).toBe(false);
  expect(() =>
    sourceFortHadNoSuccessfulRunLastRunnerTurn(corrupt, f.sources[0]),
  ).toThrow();
});
