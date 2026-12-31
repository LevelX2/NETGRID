import { expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  setCorpRunBudgetForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  glacierSmarteyeFixture,
  walkingWallSmarteyeFixture,
} from "../../test-fixtures/smarteye-reposition";

function reject(
  state: GameState,
  action: LegalAction,
  version = state.stateVersion,
) {
  const before = hashState(state);
  const eventCount = state.eventLog.length;
  const rejected = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: version,
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(state)).toBe(before);
  expect(hashState(rejected.state)).toBe(before);
  expect(rejected.state.eventLog).toHaveLength(eventCount);
}

function replay(initial: GameState, state: GameState) {
  expect(validateGameState(state).ok).toBe(true);
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
  expect(state.randomCounter).toBe(initial.randomCounter);
}

it.each([true, false])(
  "Smarteye rebind after Walking Wall move (rezzed source %s)",
  (outerRezzed) => {
    const f = walkingWallSmarteyeFixture({ outerRezzed });
    const move = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.wall && a.payload?.targetIceIndex === 0,
    )!;
    expect(move).toBeDefined();
    const moved = apply(f.state, "corp", (a) => a.actionId === move.actionId);
    expect(moved.run?.approachedIceId).toBe(f.inner);
    expect(moved.run?.encounteredIceId).toBeUndefined();
    expect(moved.activeSide).toBe("runner");
    expect(moved.run?.position).toMatchObject({
      kind: "ice",
      serverId: "hq",
      iceIndex: 1,
    });
    expect(moved.corp.credits).toBe(19);
    expect(moved.cardInstances[f.wall]).toMatchObject({
      faceup: true,
      rezzed: outerRezzed,
    });
    expect(moved.cardInstances[f.inner]).toMatchObject({
      faceup: false,
      rezzed: false,
    });
    expect(getLegalActions(moved, "corp")).toEqual([]);
    const movedView = getPlayerView(moved, "runner").servers.find(
      (s) => s.id === "hq",
    )!.ice;
    expect(movedView[0]).toMatchObject({
      known: true,
      definitionId: 102,
      rezzed: outerRezzed,
    });
    expect(movedView[1]).toMatchObject({ known: false, rezzed: false });
    expect(movedView[1]!.definitionId).toBeUndefined();
    expect(
      getPlayerView(moved, "corp").servers.find((s) => s.id === "hq")!.ice[1],
    ).toMatchObject({ definitionId: 439, rezzed: false });
    const movement = moved.eventLog.at(-1)!;
    expect(movement.publicPayload).toMatchObject({
      sourceDefinitionId: 102,
      amounts: {
        movedIceCount: 1,
        sourceIceIndex: 1,
        targetIceIndex: 0,
        newApproachIceIndex: 1,
      },
      targets: { revealedSource: !outerRezzed, newApproachIceRevealed: false },
      creditChanges: [{ side: "corp", before: 20, after: 19 }],
    });
    expect(JSON.stringify(movement.publicPayload)).not.toContain(f.inner);
    reject(moved, move, f.state.stateVersion);
    if (f.oldAction) {
      expect(moved.run?.approachIceExposeSkippedIceIdsThisRun).toContain(
        f.wall,
      );
      expect(
        moved.run?.approachIceExposeUsedSourceIdsThisRun ?? [],
      ).not.toContain(f.smart);
      reject(moved, f.oldAction, f.initial.stateVersion + 1);
    }
    // Isolated counterexample: obtain an authentic current-version Rez shape
    // from a clone where the actor is changed, submit only to the real state.
    const forged = structuredClone(moved);
    forged.activeSide = "corp";
    const premature = getLegalActions(forged, "corp").find(
      (a) => a.type === "rez_ice" && a.source === f.inner,
    )!;
    expect(premature).toBeDefined();
    reject(moved, premature);
    const expose = getLegalActions(moved, "runner").find(
      (a) =>
        a.source === f.smart &&
        a.payload?.approachIceExposeDecision === "expose",
    )!;
    expect(expose.payload?.iceId).toBe(f.inner);
    const viewed = apply(
      moved,
      "runner",
      (a) => a.actionId === expose.actionId,
    );
    expect(viewed.run?.approachIceExposeViewingIceId).toBe(f.inner);
    expect(viewed.run?.approachIceExposeUsedSourceIdsThisRun).toEqual([
      f.smart,
    ]);
    expect(viewed.cardInstances[f.inner]).toMatchObject({
      faceup: false,
      rezzed: false,
    });
    expect(getPlayerView(viewed, "runner").run?.approachedIce).toMatchObject({
      known: true,
      definitionId: 439,
      rezzed: false,
    });
    expect(getLegalActions(viewed, "corp")).toEqual([]);
    expect(viewed.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "approach_ice_expose",
      revealKind: "expose",
      cardDefinitionId: 439,
    });
    const exited = apply(viewed, "runner", (a) => a.type === "jack_out");
    expect(exited.run).toBeUndefined();
    expect(exited.corp.credits).toBe(19);
    replay(f.initial, exited);
    const resumed = apply(
      viewed,
      "runner",
      (a) => a.payload?.approachIceExposeViewDecision === "finish",
    );
    expect(resumed.activeSide).toBe("corp");
    const rezzed = apply(
      resumed,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.inner,
    );
    expect(rezzed.run?.encounteredIceId).toBe(f.inner);
    // Cerberus (439) has printed rez cost 11 in the original rule source and CardSpec.
    expect(rezzed.corp.credits).toBe(19 - 11);
    replay(f.initial, rezzed);
    const declined = apply(
      moved,
      "runner",
      (a) => a.payload?.approachIceExposeDecision === "decline",
    );
    expect(declined.activeSide).toBe("corp");
    expect(declined.run?.approachIceExposeSkippedIceIdsThisRun).toContain(
      f.inner,
    );
    expect(
      declined.run?.approachIceExposeUsedSourceIdsThisRun ?? [],
    ).not.toContain(f.smart);
    expect(getLegalActions(declined, "runner")).toEqual([]);
    expect(
      getLegalActions(declined, "corp").some(
        (a) => a.type === "rez_ice" && a.source === f.inner,
      ),
    ).toBe(true);
    replay(f.initial, declined);
  },
);

it("Smarteye rebind after Glacier leaves the attacked fort", () => {
  const f = glacierSmarteyeFixture("leaves-hq");
  expect(f.move).toBeDefined();
  const state = apply(f.state, "corp", (a) => a.actionId === f.move.actionId);
  expect(state.run?.approachedIceId).toBe(f.inner);
  expect(state.activeSide).toBe("runner");
  expect(state.run?.position).toMatchObject({
    kind: "ice",
    serverId: "hq",
    iceIndex: 0,
  });
  expect(state.corp.credits).toBe(19);
  expect(state.cardInstances[f.glacier]?.zone).toMatchObject({
    serverId: "r2",
  });
  expect(getLegalActions(state, "corp")).toEqual([]);
  expect(
    getLegalActions(state, "runner").some(
      (a) =>
        a.source === f.smart &&
        a.payload?.approachIceExposeDecision === "expose",
    ),
  ).toBe(true);
  const declined = apply(
    state,
    "runner",
    (a) => a.payload?.approachIceExposeDecision === "decline",
  );
  expect(declined.activeSide).toBe("corp");
  replay(f.initial, declined);
});

const inactiveCases: Array<{
  name: string;
  options: NonNullable<Parameters<typeof walkingWallSmarteyeFixture>[0]>;
}> = [
  { name: "no source", options: { smarteye: false } },
  {
    name: "used source",
    options: { outerRezzed: false, oldDecision: "expose" as const },
  },
  { name: "rezzed target", options: { innerRezzed: true } },
  { name: "unchanged physical outer", options: { unchangedTarget: true } },
];
it.each(inactiveCases)(
  "Smarteye rebind does not invent an offer: $name",
  ({ options }) => {
    const f = walkingWallSmarteyeFixture(options);
    const old = f.state.run?.approachedIceId;
    const move = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.wall && a.payload?.targetIceIndex === 0,
    )!;
    const state = apply(f.state, "corp", (a) => a.actionId === move.actionId);
    expect(state.run?.approachedIceId).toBe(f.target);
    if (options.unchangedTarget) expect(state.run?.approachedIceId).toBe(old);
    expect(state.activeSide).toBe("corp");
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.payload?.approachIceExposeDecision,
      ),
    ).toBe(false);
    expect(state.corp.credits).toBe(19);
    if (options.oldDecision === "expose")
      expect(state.run?.approachIceExposeUsedSourceIdsThisRun).toEqual([
        f.smart,
      ]);
    replay(f.initial, state);
  },
);

it.each(["enters-hq", "unrelated"] as const)(
  "Smarteye rebind Glacier %s uses only the actual new approach",
  (mode) => {
    const f = glacierSmarteyeFixture(mode);
    const old = f.state.run?.approachedIceId;
    expect(f.move).toBeDefined();
    const state = apply(f.state, "corp", (a) => a.actionId === f.move.actionId);
    expect(state.corp.credits).toBe(19);
    if (mode === "enters-hq") {
      expect(state.run?.approachedIceId).toBe(f.glacier);
      expect(state.cardInstances[f.glacier]).toMatchObject({
        faceup: true,
        rezzed: false,
      });
      expect(state.activeSide).toBe("runner");
      expect(getLegalActions(state, "corp")).toEqual([]);
      expect(
        getLegalActions(state, "runner").some(
          (a) =>
            a.source === f.smart &&
            a.payload?.approachIceExposeDecision === "expose",
        ),
      ).toBe(true);
    } else {
      expect(state.run?.approachedIceId).toBe(old);
      expect(state.activeSide).toBe("corp");
      expect(getLegalActions(state, "runner")).toEqual([]);
    }
    replay(f.initial, state);
  },
);

it("Smarteye rebind leaves the Glacier C mobile quote and restricted payment intact", () => {
  let state = toRunnerTurn(onrV1Game("smarteye-rebind-glacier-layered-wall"));
  state.corp.credits = 1;
  state.runner.credits = 20;
  const inner = addRezzedCorpIceForTest(state, 655, "hq", "layered");
  const source = addRezzedCorpIceForTest(state, 15, "r1", "glacier-one");
  const other = addRezzedCorpIceForTest(state, 15, "r2", "glacier-two");
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  // Deliberately isolated payment boundary after a real run start.
  setCorpRunBudgetForTest(state, "run", 1);
  const initial = structuredClone(state);
  const move = (s: GameState, id: string) =>
    getLegalActions(s, "corp").find(
      (a) =>
        a.source === id &&
        a.payload?.fortRunWindowAbility ===
          "move_self_to_outermost_position_on_other_fort" &&
        a.payload?.targetServerId === "hq",
    );
  const first = move(state, source)!;
  const second = move(state, other)!;
  expect(first).toBeDefined();
  expect(second).toBeDefined();
  const quote = JSON.parse(String(first.payload?.corpMobileIceMoveQuoteJson));
  expect(quote).toMatchObject({
    sourceIceInstanceId: source,
    targetServerId: "hq",
    corpGeneralCreditsBeforeMove: 1,
    corpCreditsAfterMove: 0,
    continuation: {
      requiresRez: false,
      rezCredits: 0,
      corpGeneralCreditsAfterDefense: 0,
    },
  });
  const before = quote.beforeIce.find(
    (card: { instanceId: string }) => card.instanceId === inner,
  );
  const after = quote.afterIce.find(
    (card: { instanceId: string }) => card.instanceId === inner,
  );
  expect(before.effectiveRunQuote.effectiveStrength).toBe(2);
  expect(after.effectiveRunQuote.effectiveStrength).toBe(3);
  const reserve = structuredClone(state);
  delete reserve.run!.corpRunTemporaryCredits;
  setCorpRunBudgetForTest(reserve, "install_rez", 1);
  expect(move(reserve, source)).toBeUndefined();
  expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
    "corpMobileIceMoveQuoteJson",
  );
  state = apply(state, "corp", (a) => a.actionId === first.actionId);
  expect(state.corp.credits).toBe(0);
  expect(state.run?.corpRunTemporaryCredits?.remaining ?? 0).toBe(0);
  expect(state.run?.approachedIceId).toBe(source);
  expect(state.activeSide).toBe("corp");
  expect(move(state, other)).toBeUndefined();
  reject(state, second, initial.stateVersion);
  for (const viewer of ["runner", "corp"] as const) {
    const cards = getPlayerView(state, viewer).servers.find(
      (s) => s.id === "hq",
    )!.ice;
    expect(
      cards.map((c) => [
        c.definitionId,
        c.effectiveRunQuote?.effectiveStrength,
      ]),
    ).toEqual(
      quote.afterIce.map(
        (c: {
          definitionId: number;
          effectiveRunQuote: { effectiveStrength: number };
        }) => [c.definitionId, c.effectiveRunQuote.effectiveStrength],
      ),
    );
  }
  replay(initial, state);
});
