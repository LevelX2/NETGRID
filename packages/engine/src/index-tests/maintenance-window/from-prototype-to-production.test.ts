import { localizedCardText } from "../../../../../tests/fixtures/card-localizations";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../index";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { toRunnerTurnFromCorpMain } from "../../test-fixtures/mechanic-smoke-fixtures";
import { assertCardSpecContract } from "@netgrid/cards";
import { cardSpec } from "../../../../cards/src/specs/maintenance-window/mw_c71_from-prototype-to-production.card-spec";
import {
  prototypeFixture,
  score,
  choose,
  offer,
  movePrior,
  assertReplay,
  apply,
} from "./from-prototype-to-production.test-support";

it("registers the reserved localized 3/2 research agenda with the exact approval", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity.cardDefinitionId).toBe(1246);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c71",
    collectorNumber: "MW-C71",
    rarity: "uncommon",
  });
  expect(cardSpec.text.localizations).toMatchObject({
    de: localizedCardText,
    fr: localizedCardText,
  });
  expect(cardSpec.rules.references[0]).toEqual({
    source: "project_ruling",
    reference:
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-c0f31d2a-efdb-47c3-a6e4-cef9daf9d005:fccc7b301b554667af19ab2c1de48dfa4b94ca03f37ca15e0e8efcd2624408ff",
  });
});

it.each([
  { prior: undefined, positions: [3] },
  { prior: { definitionId: 667 }, positions: [3] },
  { prior: { definitionId: 414 }, positions: [3] },
  {
    prior: { definitionId: 697, destination: "archives" as const },
    positions: [3],
  },
  {
    prior: { definitionId: 697, destination: "runner" as const },
    positions: [3],
  },
  { prior: { definitionId: 697 }, positions: [0, 1, 2, 3] },
  { prior: { definitionId: 1246 }, positions: [0, 1, 2, 3] },
])(
  "captures only own research present before scoring: $prior",
  ({ prior, positions }) => {
    const f = prototypeFixture(prior, true),
      state = score(f);
    expect(state.corp.scoreArea).toContain(f.agenda);
    expect(
      state
        .pendingChoice!.options.filter(
          (o) => o.value === f.source && o.metadata?.targetServerId === "hq",
        )
        .map((o) => o.metadata!.iceInstallIndex),
    ).toEqual(positions);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
  },
);

it("pays the same normal cost in every gap and freshly derives relative ICE recipients", () => {
  const f = prototypeFixture({ definitionId: 697 }, true),
    state = score(f);
  const view = getPlayerView(state, "corp");
  const options = view.pendingChoice!.options.filter(
    (o) => o.value === f.source && o.metadata?.targetServerId === "hq",
  );
  expect(options).toHaveLength(4);
  for (const [index, option] of options.entries()) {
    expect(option.metadata!.creditCost).toBe(3);
    const quote = option.corpIceInstallQuote!;
    expect(quote.iceInstallIndex).toBe(index);
    const projected = JSON.parse(
      String(quote.projection.postInstallFortRunQuoteJson),
    );
    expect(projected.complete).toBe(true);
    const after = choose(state, [String(option.id)]);
    expect(after.corp.credits).toBe(state.corp.credits - 3);
    expect(after.corp.clicks).toBe(state.corp.clicks);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.cardInstances[f.source]).toMatchObject({
      rezzed: false,
      faceup: false,
    });
    const actual = getPlayerView(after, "corp").servers.find(
      (s) => s.id === "hq",
    )!.ice;
    const expected = [...f.installed];
    expected.splice(index, 0, f.source);
    expect(actual.map((c) => c.instanceId)).toEqual(expected);
    expect(projected.iceOrder).toEqual(expected);
    for (const id of f.installed) {
      expect(
        projected.ice.find((c: { instanceId: string }) => c.instanceId === id)
          .effectiveRunQuote,
      ).toEqual(actual.find((c) => c.instanceId === id)!.effectiveRunQuote);
    }
    const enemy = getPlayerView(after, "runner");
    expect(enemy.servers.find((s) => s.id === "hq")!.ice[index]!.known).toBe(
      false,
    );
    expect(
      JSON.stringify(enemy.publicEvents.slice(f.state.eventLog.length)),
    ).not.toContain("Simple Barrier ICE");
    expect(after.eventLog.at(-1)!.publicPayload).toMatchObject({
      scoreBuildStatus: "installed",
      scoreBuildCreditsPaid: 3,
      scoreBuildIcePosition: index + 1,
    });
    assertReplay(f.state, after);
  }
});

it("keeps the before-score receipt after a later removal and across serialization", () => {
  const f = prototypeFixture({ definitionId: 697 }, true);
  const state = score(f);
  movePrior(state, f.previous!, "archives");
  const restored = JSON.parse(JSON.stringify(state)) as typeof state;
  const option = restored.pendingChoice!.options.find(
    (o) =>
      o.value === f.source &&
      o.metadata?.targetServerId === "hq" &&
      o.metadata.iceInstallIndex === 0,
  )!;
  const after = choose(restored, [option.id]);
  expect(after.corp.servers.find((s) => s.id === "hq")!.ice[0]).toBe(f.source);
  assertReplay(restored, after);
});

it("supports decline, zero-cost new forts, absent ICE and current affordability without undoing the score", () => {
  const f = prototypeFixture(undefined, true),
    state = score(f);
  const declined = choose(state, []);
  expect(declined.corp.hq).toEqual(state.corp.hq);
  expect(declined.corp.credits).toBe(state.corp.credits);
  expect(declined.eventLog.at(-1)!.publicPayload.scoreBuildStatus).toBe(
    "declined",
  );
  assertReplay(f.state, declined);
  const fresh = state.pendingChoice!.options.find(
    (o) => o.value === f.source && o.metadata?.targetServerId === "new_remote",
  )!;
  expect(fresh.metadata).toMatchObject({ creditCost: 0, iceInstallIndex: 0 });
  assertReplay(f.state, choose(state, [fresh.id]));
  const empty = prototypeFixture();
  movePrior(empty.state, empty.source, "archives");
  const noIce = score(empty);
  expect(noIce.pendingChoice).toBeUndefined();
  expect(noIce.corp.scoreArea).toContain(empty.agenda);
  expect(noIce.eventLog.at(-1)!.publicPayload.scoreBuildStatus).toBe(
    "unavailable",
  );
  const poor = prototypeFixture(undefined, true);
  poor.state.corp.credits = 2;
  const poorScored = score(poor);
  expect(
    poorScored.pendingChoice!.options.some(
      (o) => o.metadata?.targetServerId === "hq",
    ),
  ).toBe(false);
});

it("rejects stale versions, sides, invented positions and unaffordable options atomically", () => {
  const f = prototypeFixture({ definitionId: 697 }, true),
    state = score(f);
  const action = offer(state, "corp", (a) => a.type === "resolve_choice");
  const option = state.pendingChoice!.options.find(
    (o) => o.metadata?.targetServerId === "hq",
  )!;
  for (const variant of ["version", "side", "position", "price"]) {
    const current = structuredClone(state);
    if (variant === "price") current.corp.credits = 0;
    const before = hashState(current);
    const result = applyAction(current, {
      matchId: current.matchId,
      side: variant === "side" ? "runner" : "corp",
      actionId: action.actionId,
      clientKnownStateVersion:
        current.stateVersion - (variant === "version" ? 1 : 0),
      selectedChoices: {
        choiceId: current.pendingChoice!.choiceId,
        selectedOptionIds: [
          variant === "position" ? option.id + ":invalid" : option.id,
        ],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(result.state)).toBe(before);
  }
});

it.each([1, 3])(
  "uses normal research discounts and the shared zero floor with %s prior reducers",
  (count) => {
    const f = prototypeFixture({ definitionId: 414 });
    const ids = f.state.corp.rd.filter(
      (id) => f.state.cardInstances[id]!.definitionId === 414,
    );
    for (const id of ids.slice(0, count - 1)) movePrior(f.state, id, "corp");
    const zone = f.state.cardInstances[f.agenda]!.zone;
    if (zone.zone !== "serverRoot") throw Error("expected agenda root");
    addRezzedCorpRootForTest(f.state, 130, zone.serverId, "prototype_research");
    const required = count === 1 ? 1 : 0;
    f.state.cardInstances[f.agenda]!.advancementCounters = required;
    const card = getPlayerView(f.state, "corp")
      .servers.find((s) => s.id === zone.serverId)!
      .root.find((c) => c.instanceId === f.agenda)!;
    expect(card.advancementRequirement).toBe(required);
    expect(
      getLegalActions(f.state, "corp").some(
        (a) => a.type === "score_agenda" && a.source === f.agenda,
      ),
    ).toBe(true);
    const after = score(f);
    expect(after.corp.scoreArea).toContain(f.agenda);
    assertReplay(f.state, after);
  },
);

it("does not grant the scoring installation when the runner steals the agenda", () => {
  const f = prototypeFixture({ definitionId: 697 });
  let state = toRunnerTurnFromCorpMain(f.state);
  const zone = state.cardInstances[f.agenda]!.zone;
  if (zone.zone !== "serverRoot") throw Error("expected agenda root");
  const before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === zone.serverId,
    ),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "steal_agenda"),
  );
  expect(state.runner.scoreArea).toContain(f.agenda);
  expect(state.pendingChoice?.presentationKey).not.toBe(
    "corp_scored_ice_install",
  );
  expect(state.corp.hq).toContain(f.source);
  expect(
    JSON.stringify(state.eventLog.slice(before.eventLog.length)),
  ).not.toContain("scoreBuildStatus");
  assertReplay(before, state);
});
