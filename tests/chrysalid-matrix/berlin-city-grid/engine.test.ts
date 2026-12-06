import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { moveCorpCardCopyToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardSpec } from "../../../packages/cards/src/specs/chrysalid-matrix/cm_c018_berlin-city-grid.card-spec";
import {
  activate,
  apply,
  CARD,
  fixture,
  localIce,
  offered,
  place,
} from "./fixture";

it.each(["source", "unrezzed ice", "rezzed ice", "root"] as const)(
  "pays one %s and four credits, resolves privately and replays",
  (kind) => {
    const f = fixture();
    let sacrifice = f.source;
    if (kind.includes("ice"))
      sacrifice = localIce(f.state, kind === "rezzed ice");
    if (kind === "root") {
      sacrifice = moveCorpCardCopyToHq(f.state, 118);
      f.state = apply(
        f.state,
        offered(
          f.state,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === sacrifice &&
            a.payload?.serverId === "r1",
        ),
      );
    }
    const initial = structuredClone(f.state);
    const opened = activate(f.state, f.source, sacrifice);
    expect(opened.corp.credits).toBe(initial.corp.credits - 4);
    expect(opened.corp.clicks).toBe(initial.corp.clicks);
    expect(opened.corp.archives).toContain(sacrifice);
    expect(
      getPlayerView(opened, "runner").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const done = place(opened, f.target);
    expect(done.cardInstances[f.target]!.advancementCounters).toBe(1);
    expect(done.cardInstances[f.target]!.faceup).toBe(false);
    expect(done.corpDevelopment?.basicAdvanceCount).toBe(
      initial.corpDevelopment?.basicAdvanceCount,
    );
    expect(validateGameState(done)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      initial,
      done.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(done));
    const publicEvents = JSON.stringify(
      getPlayerView(done, "runner").publicEvents.slice(initial.eventLog.length),
    );
    expect(publicEvents).not.toContain(f.target);
  },
);

it("allows repeated activations and a nonagenda target without basic-advance triggers", () => {
  const f = fixture(true, 535);
  const ice = localIce(f.state);
  const first = place(activate(f.state, f.source, ice), f.target);
  const second = place(activate(first, f.source, f.source), f.target);
  expect(second.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(second.corp.credits).toBe(f.state.corp.credits - 8);
  expect(second.corp.clicks).toBe(f.state.corp.clicks);
  expect(second.pendingNormalAdvanceRewards).toBeUndefined();
});

it("excludes foreign or sacrificed targets, unaffordable and inactive sources; rejects stale/wrong-side actions atomically", () => {
  const f = fixture();
  const foreign = moveCorpCardCopyToHq(f.state, 535);
  f.state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === foreign &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const action = offered(
    f.state,
    "corp",
    (a) => a.source === f.source && a.type === "activated_card_ability",
  );
  expect(action.payload?.advancementCounterEligibleTargetIds).toBe(f.target);
  expect(action.payload?.advancementCounterEligibleTargetIds).not.toContain(
    foreign,
  );
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.source === f.source && a.payload?.sacrificeCardId === f.target,
    ),
  ).toBe(false);
  for (const change of ["credits", "unrez"] as const) {
    const s = structuredClone(f.state);
    if (change === "credits") s.corp.credits = 3;
    if (change === "unrez") s.cardInstances[f.source]!.rezzed = false;
    expect(
      getLegalActions(s, "corp").some(
        (a) => a.source === f.source && a.type === "activated_card_ability",
      ),
    ).toBe(false);
  }
  for (const side of ["corp", "runner"] as const) {
    const before = hashState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion:
        side === "corp" ? f.state.stateVersion - 1 : f.state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
  }
});

it("binds the approved printing and uses the shared mandatory region rez and replacement", () => {
  expect(cardSpec.identity.cardDefinitionId).toBe(CARD);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "chrysalid_matrix_cm-c018",
    collectorNumber: "CM-C018",
    rarity: "rare",
  });
  const f = fixture(false);
  f.state.corp.credits = 2;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(false);
  f.state.corp.credits = 30;
  const old = moveCorpCardCopyToHq(f.state, 586);
  let s = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === old &&
        a.payload?.serverId === "r1",
    ),
  );
  const initial = structuredClone(s);
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "r1",
    ),
  );
  expect(s.cardInstances[f.source]).toMatchObject({
    rezzed: true,
    faceup: true,
  });
  expect(s.corp.credits).toBe(initial.corp.credits - 3);
  expect(s.corp.archives).toContain(old);
  expect(s.corp.servers.find((x) => x.id === "r1")!.root).toEqual([
    f.target,
    f.source,
  ]);
});

it("finishes mandatory fort cleanup before the prepaid effect and preserves a surviving target", () => {
  const f = fixture();
  f.state.corp.credits = 30;
  const capacity = moveCorpCardCopyToHq(f.state, 573);
  let state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === capacity &&
        a.payload?.serverId === "r1",
    ),
  );
  const node = moveCorpCardCopyToHq(state, 524);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === node &&
        a.payload?.serverId === "r1",
    ),
  );
  const initial = structuredClone(state);
  state = activate(state, f.source, capacity);
  expect(state.pendingChoice?.continuation?.family).toBe(
    "corp_fort_capacity_cleanup",
  );
  expect(state.pendingChoice!.options.map((o) => o.value)).toEqual([node]);
  const choice = state.pendingChoice!;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: [choice.options[0]!.id] },
  );
  expect(state.pendingChoice?.advancementDistribution?.sourceServerId).toBe(
    "r1",
  );
  state = place(state, f.target);
  expect(state.corp.credits).toBe(initial.corp.credits - 4);
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(1);
  expect(state.corp.archives).toEqual(expect.arrayContaining([capacity, node]));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});
