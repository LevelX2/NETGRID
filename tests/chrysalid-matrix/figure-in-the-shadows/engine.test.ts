import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  offer,
  choose,
  assertReplay,
  setupFigure,
  startFigureRun,
  installFigureTarget,
  moveFigure,
} from "./fixture";

it("installs the chosen affordable HQ Sysop at start of a real run, consumes the source, pays exact rez, and resumes", () => {
  const f = startFigureRun(2, "exact");
  expect(f.open.pendingChoice?.source).toBe("corp.root_support_install");
  expect(
    f.open.pendingChoice?.options
      .filter((o) => o.value === f.target)
      .map((o) => o.metadata?.targetServerId),
  ).toEqual(["hq"]);
  expect(JSON.stringify(getPlayerView(f.open, "runner"))).not.toContain(
    f.target,
  );
  expect(JSON.stringify(getPlayerView(f.open, "runner"))).not.toContain(
    f.secret,
  );
  const before = hashState(f.open);
  const action = offer(f.open, "corp", (a) => a.type === "resolve_choice");
  const rejected = applyAction(f.open, {
    matchId: f.open.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: f.open.stateVersion,
    selectedChoices: {
      choiceId: f.open.pendingChoice!.choiceId,
      selectedOptionIds: [`install:${f.target}:rd`],
    },
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(f.open)).toBe(before);
  const after = installFigureTarget(f.open, f.target, "hq");
  expect(after.corp.credits).toBe(0);
  expect(after.corp.archives).toContain(f.source);
  expect(after.corp.hq).not.toContain(f.target);
  expect(after.cardInstances[f.target]).toMatchObject({
    rezzed: true,
    zone: { zone: "serverRoot", serverId: "hq" },
  });
  expect(after.run?.runId).toBe(f.open.run?.runId);
  expect(after.pendingChoice?.source).not.toBe("corp.root_support_install");
  expect(JSON.stringify(getPlayerView(after, "runner"))).not.toContain(
    f.secret,
  );
  assertReplay(f.state, after);
});

it("shows the same public run-start window one credit short; no illegal payment or source loss", () => {
  const f = startFigureRun(1, "short");
  expect(f.open.pendingChoice?.source).toBe("corp.root_support_install");
  expect(f.open.pendingChoice?.options.map((o) => o.id)).toEqual(["decline"]);
  const after = choose(f.open, "decline");
  expect(after.corp.credits).toBe(1);
  expect(after.corp.hq).toContain(f.target);
  expect(after.cardInstances[f.source]?.rezzed).toBe(true);
  assertReplay(f.state, after);
});

it("pays one action and two credits, derezzes and moves an existing Sysop, then independently chooses whether to rez", () => {
  const f = moveFigure(3, "paid-move");
  expect(f.moved.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(f.moved.corp.credits).toBe(1);
  expect(f.moved.cardInstances[f.target]).toMatchObject({
    rezzed: false,
    zone: { zone: "serverRoot", serverId: "rd" },
  });
  expect(f.moved.pendingChoice?.source).toBe("corp.root_support_rez");
  const accepted = choose(f.moved, "rez");
  expect(accepted.corp.credits).toBe(0);
  expect(accepted.cardInstances[f.target]?.rezzed).toBe(true);
  const declined = choose(f.moved, "decline");
  expect(declined.corp.credits).toBe(1);
  expect(declined.cardInstances[f.target]?.rezzed).toBe(false);
  assertReplay(f.state, accepted);
  assertReplay(f.state, declined);
});

it("allows a funded move without budget for optional rez and rejects same fort, new forts and illegal destinations", () => {
  const f = moveFigure(2, "zero-rez");
  expect(f.moved.corp.credits).toBe(0);
  expect(f.moved.pendingChoice).toBeUndefined();
  expect(f.moved.cardInstances[f.target]?.rezzed).toBe(false);
  assertReplay(f.state, f.moved);

  const short = setupFigure(1, "short-move");
  addRezzedCorpRootForTest(short.state, 30, "hq", "cannot-pay");
  expect(
    getLegalActions(short.state, "corp").some(
      (a) => a.payload?.corpRootSupportMode === "move",
    ),
  ).toBe(false);
  const legality = setupFigure(20, "destination");
  const hqOnly = addRezzedCorpRootForTest(
    legality.state,
    1016,
    "hq",
    "hq-only",
  );
  const normal = addRezzedCorpRootForTest(
    legality.state,
    30,
    "hq",
    "unrestricted",
  );
  const offers = getLegalActions(legality.state, "corp").filter(
    (a) => a.payload?.corpRootSupportMode === "move",
  );
  expect(offers.some((a) => a.payload?.targetCardId === hqOnly)).toBe(false);
  expect(
    offers
      .filter((a) => a.payload?.targetCardId === normal)
      .map((a) => a.payload?.serverId)
      .sort(),
  ).toEqual(["r1", "rd"]);
});

it("offers the same trash-to-pull Sysop ability during Corp main without spending a click", () => {
  const f = startFigureRun(2, "main-fixture");
  // Use a separate genuine Corp-main board rather than toggling a timing flag.
  const main = setupFigure(2, "main");
  const id = addCorpCardToHqForTest(main.state, 1016, "main-target");
  const open = apply(
    main.state,
    offer(
      main.state,
      "corp",
      (a) => a.payload?.corpRootSupportMode === "install",
    ),
  );
  expect(open.corp.clicks).toBe(main.state.corp.clicks);
  const result = installFigureTarget(open, id, "hq");
  expect(result.corp.clicks).toBe(main.state.corp.clicks);
  expect(result.cardInstances[id]?.rezzed).toBe(true);
  expect(result.corp.archives).toContain(main.source);
  expect(f.open.pendingChoice?.source).toBe("corp.root_support_install");
  assertReplay(main.state, result);
});

it("honors Pavit's explicit rez window without forbidding an otherwise legal move", () => {
  const f = startFigureRun(20, "pavit", 127);
  expect(f.open.pendingChoice?.options.some((o) => o.value === f.target)).toBe(
    false,
  );
  const move = setupFigure(20, "pavit-move");
  addRezzedCorpRootForTest(move.state, 30, "r2", "creates-existing-fort");
  const pavit = addRezzedCorpRootForTest(
    move.state,
    127,
    "r1",
    "already-rezzed-pavit",
  );
  const action = offer(
    move.state,
    "corp",
    (a) =>
      a.payload?.corpRootSupportMode === "move" &&
      a.payload?.targetCardId === pavit &&
      a.payload?.serverId === "r2",
  );
  const after = apply(move.state, action);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.cardInstances[pavit]).toMatchObject({
    rezzed: false,
    zone: { zone: "serverRoot", serverId: "r2" },
  });
});

it("retains deterministic Doom interruption and does not pretend the archived Sysop was rezzed", () => {
  const main = setupFigure(2, "doom");
  main.state.purgeableRunnerVirusCounters = { corp: { doom: 30 } };
  const id = addCorpCardToHqForTest(main.state, 1016, "doom-target");
  const open = apply(
    main.state,
    offer(
      main.state,
      "corp",
      (a) => a.payload?.corpRootSupportMode === "install",
    ),
  );
  const after = installFigureTarget(open, id, "hq");
  expect(after.corp.credits).toBe(2);
  expect(after.corp.archives).toEqual(
    expect.arrayContaining([main.source, id]),
  );
  const payload = getPlayerView(after, "runner").publicEvents.at(
    -1,
  )?.publicPayload;
  expect(payload).toMatchObject({ rootSupportStatus: "install_interrupted" });
  expect(payload?.rootSupportPaid).toBeUndefined();
  assertReplay(main.state, after);
});

it("rejects a stale live quote without consuming payment, source, or selected HQ item", () => {
  const f = startFigureRun(2, "stale-price");
  const option = f.open.pendingChoice?.options.find(
    (o) => o.value === f.target,
  )!;
  const action = offer(f.open, "corp", (a) => a.type === "resolve_choice");
  f.open.corp.credits = 1;
  const snapshot = hashState(f.open);
  const rejected = applyAction(f.open, {
    matchId: f.open.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: f.open.stateVersion,
    selectedChoices: {
      choiceId: f.open.pendingChoice!.choiceId,
      selectedOptionIds: [option.id],
    },
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(f.open)).toBe(snapshot);
  expect(f.open.corp.hq).toContain(f.target);
  expect(f.open.corp.archives).not.toContain(f.source);
});
