import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  fixture,
  offer,
  apply,
  nextCorpTurn,
  withdraw,
  mandatoryDraw,
  finishTurn,
  LEASING,
} from "../../test-fixtures/north-quay-leasing-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { spendCardCounter } from "../../game/state/turn-flags-counters";
import * as bindings from "../../ability-engine/card-capability-binding";
import * as registry from "../../card-implementations/registry";

afterEach(() => vi.restoreAllMocks());
it("cannot spend stored withdrawal credits on ICE rez, then pays only ordinary credits", () => {
  const f = fixture();
  let s = f.state;
  const ice = Object.values(s.cardInstances).find(
    (c) => c.definitionId === 449 && c.zone.zone === "rd",
  )!.instanceId;
  removeFromAllZones(s, ice);
  s.corp.hq.push(ice);
  s.cardInstances[ice]!.zone = { side: "corp", zone: "hq" };
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === "hq",
    ),
  );
  s = finishTurn(s, "corp");
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const rez = offer(
    s,
    "corp",
    (a) => a.type === "rez_ice" && a.payload?.cardId === ice,
  );
  const cost = rez.costs.reduce((sum, item) => sum + (item.credits ?? 0), 0);
  expect(cost).toBeGreaterThan(0);
  const insufficient = structuredClone(s);
  insufficient.corp.credits = cost - 1;
  expect(insufficient.cardInstances[f.source]!.counters?.bit).toBe(9);
  expect(
    getLegalActions(insufficient, "corp").some(
      (a) => a.type === "rez_ice" && a.payload?.cardId === ice,
    ),
  ).toBe(false);
  s.corp.credits = cost;
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "rez_ice" && a.payload?.cardId === ice),
  );
  expect(s.cardInstances[ice]!.rezzed).toBe(true);
  expect(s.corp.credits).toBe(0);
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(9);
  expect(s.pendingChoice).toBeUndefined();
  replay(before, s);
});
it("loses the reserve to a native three-credit access trash without paying out", () => {
  const f = fixture();
  let s = finishTurn(f.state, "corp");
  const before = structuredClone(s),
    pool = s.corp.credits,
    runner = s.runner.credits;
  const zone = s.cardInstances[f.source]!.zone;
  if (zone.zone !== "serverRoot") throw Error("Expected installed source");
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === zone.serverId,
    ),
  );
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "access_card"),
  );
  const trash = offer(
    s,
    "runner",
    (a) => a.type === "trash_accessed_card" && a.source === f.source,
  );
  expect(trash.costs).toEqual([{ credits: 3 }]);
  s = apply(s, trash);
  expect(s.cardInstances[f.source]!.zone.zone).toBe("archives");
  expect(s.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  expect(s.corp.credits).toBe(pool);
  expect(s.runner.credits).toBe(runner - 3);
  replay(before, s);
});
it.each([
  [523, 2],
  [538, 1],
])("keeps the fixed campaign %i automatic with payout %i", (id, amount) => {
  const f = fixture(false);
  let s = f.state;
  const source = Object.values(s.cardInstances).find(
    (c) => c.definitionId === id && c.zone.zone === "rd",
  )!.instanceId;
  removeFromAllZones(s, source);
  s.corp.hq.push(source);
  s.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
  const before = structuredClone(s);
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "new_remote",
    ),
  );
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
  expect(s.cardInstances[source]!.counters?.bit).toBe(12);
  s = finishTurn(s, "corp");
  const pool = s.corp.credits;
  s = finishTurn(s, "runner");
  expect(s.pendingChoice).toBeUndefined();
  expect(s.corp.credits).toBe(pool + amount!);
  expect(s.cardInstances[source]!.counters?.bit).toBe(12 - amount!);
  replay(before, s);
});
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
}
it("loads only on actual rez and pays nine credits over three starts before one compulsory trash", () => {
  const unready = fixture(true, false);
  expect(unready.state.cardInstances[unready.source]!.counters?.bit ?? 0).toBe(
    0,
  );
  expect(unready.state.cardInstances[unready.source]!.zone.zone).toBe(
    "serverRoot",
  );
  expect(
    getPlayerView(unready.state, "runner")
      .servers.flatMap((s) => s.root)
      .find((c) => c.instanceId === unready.source)?.definitionId,
  ).toBeUndefined();
  const f = fixture();
  expect(f.state.corp.credits).toBe(9);
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(9);
  expect(f.state.pendingChoice).toBeUndefined();
  let s = f.state;
  for (let turn = 0; turn < 3; turn++) {
    const pending = nextCorpTurn(s),
      pool = pending.corp.credits;
    s = withdraw(pending, 3);
    expect(s.corp.credits).toBe(pool + 3);
    expect(s.pendingChoice).toBeUndefined();
    s = mandatoryDraw(s);
  }
  expect(s.cardInstances[f.source]!.zone.zone).toBe("archives");
  const effects = getPlayerView(s, "runner").publicEvents.flatMap(
    (e) => e.publicPayload.resolvedEffects ?? [],
  );
  expect(
    effects
      .filter((e) => e.kind === "take_hosted_credits")
      .map((e) => e.amount),
  ).toEqual([3, 3, 3]);
  expect(
    effects.filter((e) => e.kind === "trash_source_when_empty"),
  ).toHaveLength(1);
  replay(f.before, s);
});
it.each([0, 1, 2, 3])(
  "takes exactly %i without an action, repeats or a bank refill",
  (amount) => {
    const f = fixture(),
      pending = nextCorpTurn(f.state);
    expect(pending.pendingChoice!.options.map((o) => o.value)).toEqual([
      0, 1, 2, 3,
    ]);
    const after = withdraw(pending, amount);
    expect(after.corp.credits).toBe(pending.corp.credits + amount);
    expect(after.corp.clicks).toBe(pending.corp.clicks);
    expect(after.cardInstances[f.source]!.counters?.bit).toBe(9 - amount);
    expect(after.pendingChoice).toBeUndefined();
    replay(f.before, after);
  },
);
it.each([1, 2])(
  "bounds the remaining %i credits and keeps the final public source after trash",
  (stored) => {
    const f = fixture();
    spendCardCounter(f.state, f.source, "bit", 9 - stored);
    const pending = nextCorpTurn(f.state),
      before = structuredClone(pending);
    expect(pending.pendingChoice!.options.map((o) => o.value)).toEqual(
      Array.from({ length: stored + 1 }, (_, n) => n),
    );
    const after = withdraw(pending, stored);
    expect(after.cardInstances[f.source]!.zone.zone).toBe("archives");
    for (const side of ["corp", "runner"] as const)
      expect(
        getPlayerView(after, side).publicEvents.at(-1)!.publicPayload
          .hostedCreditWithdrawal?.resolved,
      ).toMatchObject({
        sourceDefinitionId: LEASING,
        amount: stored,
        storedCredits: 0,
        poolCredits: pending.corp.credits + stored,
      });
    replay(before, after);
  },
);
it("rejects foreign, stale and invalid amount choices without a mutation", () => {
  const pending = nextCorpTurn(fixture().state),
    action = offer(pending, "corp", (a) => a.type === "resolve_choice");
  const original = hashState(pending);
  for (const wrong of [
    { side: "runner" as const },
    { clientKnownStateVersion: pending.stateVersion - 1 },
    {
      selectedChoices: {
        choiceId: pending.pendingChoice!.choiceId,
        selectedOptionIds: ["take_4"],
      },
    },
  ]) {
    expect(
      applyAction(pending, {
        matchId: pending.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: pending.stateVersion,
        selectedChoices: {
          choiceId: pending.pendingChoice!.choiceId,
          selectedOptionIds: ["take_1"],
        },
        ...wrong,
      }).ok,
    ).toBe(false);
    expect(hashState(pending)).toBe(original);
  }
});
it("preserves remaining credits while derezzed and adds nine on the next actual rez", () => {
  const f = fixture();
  let s = mandatoryDraw(withdraw(nextCorpTurn(f.state), 2));
  // Controlled derez boundary; all subsequent turns and the re-rez are native.
  s.cardInstances[f.source]!.rezzed = false;
  s.cardInstances[f.source]!.faceup = false;
  const before = structuredClone(s);
  s = nextCorpTurn(s);
  expect(s.pendingChoice).toBeUndefined();
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(7);
  s = mandatoryDraw(s);
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "rez_card" && a.source === f.source),
  );
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(16);
  replay(before, s);
});
it("keeps copies independent and does not redirect start income to Investment Firm", () => {
  const f = fixture();
  let s = f.state;
  for (const id of [LEASING, 541]) {
    const source = Object.values(s.cardInstances).find(
      (c) => c.definitionId === id && c.zone.zone === "rd",
    )!.instanceId;
    removeFromAllZones(s, source);
    s.corp.hq.push(source);
    s.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
    s = apply(
      s,
      offer(
        s,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "new_remote",
      ),
    );
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "rez_card" && a.source === source),
    );
  }
  const sources = Object.values(s.cardInstances).filter(
    (c) => c.definitionId === LEASING && c.rezzed,
  );
  s = nextCorpTurn(s);
  const before = structuredClone(s),
    pool = s.corp.credits;
  for (const [index, source] of sources.entries()) {
    if (s.pendingChoice?.source.startsWith("corp_start.order"))
      s = apply(
        s,
        offer(s, "corp", (a) => a.type === "resolve_choice"),
        {
          choiceId: s.pendingChoice.choiceId,
          selectedOptionIds: ["source_" + source.instanceId],
        },
      );
    expect(s.pendingChoice?.sourceCardInstanceId).toBe(source.instanceId);
    s = withdraw(s, index + 1);
  }
  expect(sources).toHaveLength(2);
  expect(s.corp.credits).toBe(pool + 3);
  expect(s.pendingChoice).toBeUndefined();
  expect(
    sources.map((c) => s.cardInstances[c.instanceId]!.counters?.bit),
  ).toEqual([8, 7]);
  replay(before, s);
});
it.each([
  ["trash_source", true],
  ["retain", true],
  ["trash_source", false],
] as const)(
  "applies external emptying with %s and active=%s independently",
  (onEmpty, active) => {
    const f = fixture();
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        const source = impl?.restrictedHostedCreditSource;
        return id === LEASING &&
          impl &&
          source?.availability === "corp_rezzed_root"
          ? { ...impl, restrictedHostedCreditSource: { ...source, onEmpty } }
          : impl;
      },
    );
    spendCardCounter(f.state, f.source, "bit", 9);
    f.state.cardInstances[f.source]!.rezzed = active;
    const before = structuredClone(f.state);
    const s = apply(
      f.state,
      offer(f.state, "corp", (a) => a.type === "gain_credit"),
    );
    expect(s.cardInstances[f.source]!.zone.zone).toBe(
      onEmpty === "trash_source" && active ? "archives" : "serverRoot",
    );
    expect(s.corp.credits).toBe(before.corp.credits + 1);
    replay(before, s);
  },
);
it.each([1, 4])(
  "preserves the independent start maximum %i through the existing lifecycle choice",
  (maximum) => {
    const original = bindings.lifecycleForDefinition;
    vi.spyOn(bindings, "lifecycleForDefinition").mockImplementation((d) => {
      const lifecycle = original(d);
      if (d.id !== LEASING || !lifecycle?.start_of_corp_turn) return lifecycle;
      return {
        ...lifecycle,
        start_of_corp_turn: lifecycle.start_of_corp_turn.map((a) => ({
          ...a,
          effects: a.effects.map((e) =>
            e.kind === "take_hosted_credits" ? { ...e, amount: maximum } : e,
          ),
        })),
      };
    });
    const f = fixture(),
      pending = nextCorpTurn(f.state);
    expect(pending.pendingChoice!.options.map((o) => o.value)).toEqual(
      Array.from({ length: maximum + 1 }, (_, n) => n),
    );
    const after = withdraw(pending, maximum);
    expect(after.corp.credits).toBe(pending.corp.credits + maximum);
    replay(f.before, after);
  },
);
