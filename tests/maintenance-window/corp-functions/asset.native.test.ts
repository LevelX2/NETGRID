import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToArchives,
  moveCorpCardToHq,
  removeEverywhere,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  corpChoice,
  corpMain,
  installExchange,
  nextCorpStart,
  offer,
  rezExchange,
  toCorpMain,
} from "./fixture";

function replay(
  before: ReturnType<typeof corpMain>,
  after: ReturnType<typeof corpMain>,
) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replayed = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replayed.ok).toBe(true);
  expect(hashState(replayed.state)).toBe(hashState(after));
}

it("pays native install/rez costs, reveals only on rez, and grants no retroactive income", () => {
  const state = corpMain(637, 4),
    install = offer(state, "corp", "install_card", 637, "new_remote");
  expect(install.costs).toEqual([{ clicks: 1 }]);
  const installed = apply(state, install),
    assetId = install.source;
  expect(installed.corp.credits).toBe(4);
  expect(installed.corp.clicks).toBe(2);
  expect(
    JSON.stringify(installed.eventLog.at(-1)!.publicPayload),
  ).not.toContain("South Ring Exchange");
  expect(
    JSON.stringify(installed.eventLog.at(-1)!.publicPayload),
  ).not.toContain('"cardDefinitionId":637');
  const hidden = getPlayerView(installed, "runner").servers.find(
    (server) => server.id === "r1",
  )!.root[0]!;
  expect(hidden.known).toBe(false);
  expect(hidden).not.toHaveProperty("title");
  const rez = offer(installed, "corp", "rez_card", 637);
  expect(rez.costs).toEqual([{ credits: 4 }]);
  const after = apply(installed, rez);
  expect(after.corp.credits).toBe(0);
  expect(after.corp.clicks).toBe(2);
  expect(after.cardInstances[assetId]!.rezzed).toBe(true);
  expect(
    getPlayerView(after, "runner").servers.find((server) => server.id === "r1")!
      .root[0],
  ).toMatchObject({
    known: true,
    definitionId: 637,
    title: "South Ring Exchange",
  });
  expect(after.cardInstances[assetId]).not.toHaveProperty("counters.bit");
  replay(state, after);
});

it("revalidates the asset's live rez payment, Side and StateVersion", () => {
  const state = installExchange(corpMain(637, 4)),
    rez = offer(state, "corp", "rez_card", 637),
    before = hashState(state);
  for (const binding of [
    { side: "runner" as const, version: state.stateVersion },
    { side: "corp" as const, version: state.stateVersion - 1 },
  ]) {
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: binding.side,
        actionId: rez.actionId,
        clientKnownStateVersion: binding.version,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
  }
  state.corp.credits = 3;
  const poor = hashState(state);
  expect(
    getLegalActions(state, "corp").some(
      (action) => action.actionId === rez.actionId,
    ),
  ).toBe(false);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: rez.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(poor);
});

it("triggers once at the next Corp start, never at Runner start, and continues beyond thirteen payouts", () => {
  const state = rezExchange(installExchange(corpMain())),
    assetId = state.corp.servers.find((server) => server.id === "r1")!.root[0]!;
  const before = structuredClone(state);
  let current = state;
  for (let count = 1; count <= 14; count++) {
    const runner = toRunnerTurnFromCorpMain(current);
    expect(runner.corp.credits).toBe(before.corp.credits + count - 1);
    current = apply(runner, offer(runner, "runner", "end_turn"));
    expect(current.corp.credits).toBe(before.corp.credits + count);
    expect(current.cardInstances[assetId]!.rezzed).toBe(true);
    expect(current.cardInstances[assetId]).not.toHaveProperty("counters.bit");
    const credited = current.corp.credits;
    current = toCorpMain(current);
    expect(current.corp.credits).toBe(credited);
  }
  expect(current.corp.archives).not.toContain(assetId);
  replay(before, current);
});

it("does not pay before rez or after rezzing later in that Corp turn", () => {
  const state = installExchange(corpMain()),
    before = structuredClone(state);
  const start = nextCorpStart(state);
  expect(start.corp.credits).toBe(20);
  let current = toCorpMain(start);
  current = rezExchange(current);
  expect(current.corp.credits).toBe(16);
  current = nextCorpStart(current);
  expect(current.corp.credits).toBe(17);
  replay(before, current);
});

it.each(["hq", "archives", "runner_score"] as const)(
  "does not treat an asset in %s as an active Corp source",
  (zone) => {
    const state = corpMain();
    if (zone === "archives") moveCorpCardToArchives(state, 637);
    if (zone === "runner_score") scoreRunnerAgendaForTest(state, 637);
    const before = structuredClone(state),
      after = nextCorpStart(state);
    expect(after.corp.credits).toBe(20);
    expect(after.runner.credits).toBe(state.runner.credits);
    replay(before, after);
  },
);

it("applies two separate rezzed copies once each with the normal private start-order choice", () => {
  let state = rezExchange(installExchange(corpMain()));
  const copy = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 637 && card.zone.zone === "rd",
  )!;
  removeEverywhere(state, copy.instanceId);
  state.corp.hq.push(copy.instanceId);
  copy.zone = { side: "corp", zone: "hq" };
  state = installExchange(state);
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (action) =>
        action.type === "rez_card" && action.source === copy.instanceId,
    )!,
  );
  expect(state.corp.credits).toBe(12);
  const before = structuredClone(state);
  state = nextCorpStart(state);
  expect(state.pendingChoice?.source).toContain("corp_start.order:");
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  expect(state.corp.credits).toBe(12);
  const beforeChoice = hashState(state),
    choice = offer(state, "corp", "resolve_choice");
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: choice.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ["source_not_installed"],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(beforeChoice);
  const first = state.pendingChoice!.options[0]!.id;
  state = corpChoice(state, first);
  expect(state.corp.credits).toBe(14);
  expect(state.pendingChoice).toBeUndefined();
  replay(before, state);
});

it("stops while uninstalled and requires the normal install/rez costs on reinstall", () => {
  let state = rezExchange(installExchange(corpMain()));
  state = toCorpMain(nextCorpStart(state));
  expect(state.corp.credits).toBe(17);
  const returned = moveCorpCardToHq(state, 637);
  expect(state.corpDevelopment.continuouslyInstalledCardIds).not.toContain(
    returned,
  );
  const before = structuredClone(state);
  state = toCorpMain(nextCorpStart(state));
  expect(state.corp.credits).toBe(17);
  state = rezExchange(installExchange(state));
  expect(state.corp.credits).toBe(13);
  state = nextCorpStart(state);
  expect(state.corp.credits).toBe(14);
  replay(before, state);
});

it("uses the printed three-credit Runner access trash price and then stops paying", () => {
  let state = toRunnerTurnFromCorpMain(
    rezExchange(installExchange(corpMain())),
  );
  const assetId = state.corp.servers.find((server) => server.id === "r1")!
    .root[0]!;
  state.runner.credits = 5;
  const before = structuredClone(state);
  state = apply(state, offer(state, "runner", "start_run", undefined, "r1"));
  state = apply(state, offer(state, "runner", "access_card"));
  const trash = offer(state, "runner", "trash_accessed_card");
  expect(trash.costs).toEqual([{ credits: 5 }]);
  state.runner.credits = 4;
  const poor = hashState(state);
  expect(
    getLegalActions(state, "runner").some(
      (action) => action.type === "trash_accessed_card",
    ),
  ).toBe(false);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: trash.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(poor);
  state.runner.credits = 5;
  state = apply(state, trash);
  expect(state.runner.credits).toBe(0);
  expect(state.corp.archives).toContain(assetId);
  const credits = state.corp.credits;
  state = apply(state, offer(state, "runner", "end_turn"));
  expect(state.corp.credits).toBe(credits);
  replay(before, state);
});
