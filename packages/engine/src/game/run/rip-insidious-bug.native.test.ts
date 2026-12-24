import { expect, it } from "vitest";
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
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { insidiousBugFixture } from "../../../../../tests/cards/insidious-bug/fixture";
import { quoteCorpRezCost } from "../payment/corp-rez-cost";
import { uninstallCorpInstalledCardToHq } from "../state/zone-mutation";

type State = ReturnType<typeof insidiousBugFixture>["state"];
const install = (s: State, source: string) =>
  apply(s, "runner", (a) => a.type === "install_card" && a.source === source);
const start = (s: State, serverId = "archives") =>
  apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
const pass = (s: State) => apply(s, "corp", (a) => a.type === "decline_rez");
const onward = (s: State) =>
  apply(s, "runner", (a) => a.type === "continue_run");
const rezOffered = (s: State, id: string) =>
  getLegalActions(s, "corp").some(
    (a) => a.type === "rez_ice" && a.source === id,
  );

it("marks only actual passage, locks the same hidden ICE at two, and clears it through the three-action purge", () => {
  const f = insidiousBugFixture();
  const initial = f.state;
  const installOffer = (state: State) =>
    getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === f.programs[0],
    );
  const justEnough = structuredClone(initial);
  justEnough.runner.credits = 2;
  expect(installOffer(justEnough)).toBeUndefined();
  justEnough.runner.credits = 3;
  expect(installOffer(justEnough)?.costs).toEqual([{ clicks: 1, credits: 3 }]);
  expect(install(justEnough, f.programs[0]!).runner.credits).toBe(0);
  let state = install(initial, f.programs[0]!);
  expect(state.runner.credits).toBe(initial.runner.credits - 3);
  let approach = start(state);
  expect(approach.run?.attackedServerId).toBe("archives");
  expect(approach.run?.position).toEqual({ kind: "ice", serverId: "archives", iceIndex: 0 });
  expect(approach.run?.approachedIceId).toBe(f.target);
  const ownIce = getPlayerView(approach, "corp").servers.find(({ id }) => id === "archives")!.ice[0]!;
  const hiddenIce = getPlayerView(approach, "runner").servers.find(({ id }) => id === "archives")!.ice[0]!;
  expect(ownIce).toMatchObject({ instanceId: f.target, definitionId: f.iceDefinition, known: true });
  expect(hiddenIce.known).toBe(false);
  expect(hiddenIce.definitionId).toBeUndefined();
  expect(hiddenIce.instanceId).not.toBe(f.target);
  expect(approach.cardInstances[f.target]?.counters?.bug).toBeUndefined();
  expect(rezOffered(approach, f.target)).toBe(true);
  state = pass(approach);
  expect(state.cardInstances[f.target]?.counters?.bug).toBe(1);
  state = onward(state);
  expect(state.run).toBeUndefined();
  approach = start(state);
  expect(rezOffered(approach, f.target)).toBe(true);
  state = pass(approach);
  expect(state.cardInstances[f.target]?.counters?.bug).toBe(2);
  expect(state.cardInstances[f.other]?.counters?.bug).toBeUndefined();
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(state, side);
    const card = view.servers.find(({ id }) => id === "archives")!.ice[0]!;
    expect(card.counterDisplays).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          counterType: "bug",
          amount: 2,
          displayKind: "virus",
        }),
      ]),
    );
    const effects =
      view.publicEvents.at(-1)?.publicPayload.counterMutations ?? [];
    const marker = effects.find((effect) => effect.counterType === "bug");
    expect(marker).toMatchObject({
      operation: "add",
      amount: 1,
      before: 1,
      after: 2,
      scope: {
        kind: "installed_corp_card",
        area: "ice",
        serverId: "archives",
        positionKey: "ice:0",
      },
    });
    expect(JSON.stringify(marker)).not.toContain(f.target);
    expect(marker).not.toHaveProperty("cardDefinitionId");
    if (side === "runner") {
      expect(card).toMatchObject({ known: false, counters: { bug: 2 } });
      expect(card.definitionId).toBeUndefined();
      expect(card.instanceId).not.toBe(f.target);
      const other = view.servers.find(({ id }) => id === "hq")!.ice[0]!;
      expect(other.known).toBe(false);
      expect(other.definitionId).toBeUndefined();
      expect(other.instanceId).not.toBe(f.other);
      expect(other.counters?.bug).toBeUndefined();
    } else {
      expect(card).toMatchObject({ instanceId: f.target, definitionId: f.iceDefinition, known: true });
      const other = view.servers.find(({ id }) => id === "hq")!.ice[0]!;
      expect(other).toMatchObject({ instanceId: f.other, definitionId: f.iceDefinition, known: true });
      expect(other.counters?.bug).toBeUndefined();
    }
  }
  expect(quoteCorpRezCost(state, f.target).canPay).toBe(false);
  expect(
    quoteCorpRezCost(state, f.target, { waiveBaseCreditCost: true }).canPay,
  ).toBe(false);
  expect(quoteCorpRezCost(state, f.other).canPay).toBe(true);
  state = toCorpTurnFromRunnerMain(onward(state));
  expect(state.corp.clicks).toBe(3);
  state = apply(state, "corp", (a) => a.type === "purge_virus_counters");
  expect(state.corp.clicks).toBe(0);
  expect(state.cardInstances[f.target]?.counters?.bug).toBeUndefined();
  expect(quoteCorpRezCost(state, f.target).canPay).toBe(true);
  state = apply(state, "corp", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = applyChoices(
      state,
      "corp",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  approach = start(state);
  expect(rezOffered(approach, f.target)).toBe(true);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    approach.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(approach));
});

it("adds a marker for each installed copy in a single pass, never for a copy in Grip", () => {
  const f = insidiousBugFixture(3);
  let state = install(f.state, f.programs[0]!);
  state = install(state, f.programs[1]!);
  state = pass(start(state));
  expect(state.cardInstances[f.target]?.counters?.bug).toBe(2);
  expect(state.runner.grip).toContain(f.programs[2]);
  const detached = structuredClone(state);
  detached.runner.rig.programs = [];
  expect(quoteCorpRezCost(detached, f.target).canPay).toBe(false);
  uninstallCorpInstalledCardToHq(detached, f.target);
  expect(detached.cardInstances[f.target]?.counters?.bug).toBeUndefined();
});

it("does not credit an ICE that was rezzed rather than passed unrezzed, or apply an old offer", () => {
  const f = insidiousBugFixture();
  let state = start(install(f.state, f.programs[0]!));
  const action = getLegalActions(state, "corp").find(
    (a) => a.type === "rez_ice",
  )!;
  const version = state.stateVersion;
  state = apply(state, "corp", (a) => a.actionId === action.actionId);
  expect(state.cardInstances[f.target]?.rezzed).toBe(true);
  expect(state.cardInstances[f.target]?.counters?.bug).toBeUndefined();
  state = onward(state);
  expect(state.cardInstances[f.target]?.counters?.bug).toBeUndefined();
  const beforeStale = hashState(state);
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: version,
    idempotencyKey: "expired-bug-rez",
  });
  expect(stale.ok).toBe(false);
  expect(hashState(state)).toBe(beforeStale);
});

it("lets Code Viral Cache preserve visible Bug markers without disclosing the ICE", () => {
  const f = insidiousBugFixture(2);
  const cache = "runner-viral-cache-installed";
  f.state.runner.rig.resources.push(cache);
  f.state.cardInstances[cache] = {
    ...f.state.cardInstances[f.programs[0]!]!,
    instanceId: cache,
    definitionId: 367,
    zone: { side: "runner", zone: "rig" },
    faceup: true,
  };
  let state = f.state;
  for (const source of f.programs) state = install(state, source);
  state = toCorpTurnFromRunnerMain(onward(pass(start(state))));
  state = apply(state, "corp", (a) => a.type === "purge_virus_counters");
  const options = getPlayerView(state, "runner").pendingChoice!.options;
  expect(options.map((entry) => entry.id)).toEqual([
    "bug_ice:archives:0:1",
    "bug_ice:archives:0:2",
  ]);
  expect(JSON.stringify(options)).not.toContain(f.target);
  expect(getPlayerView(state, "corp").pendingChoice?.options ?? []).toEqual([]);
  const runnerChoice = getLegalActions(state, "runner").find((a) => a.type === "resolve_choice")!;
  expect(runnerChoice).toBeDefined();
  const locked = hashState(state);
  expect(applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: runnerChoice.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [options[0]!.id] },
  }).ok).toBe(false);
  expect(hashState(state)).toBe(locked);
  const before = state;
  state = applyChoices(
    state,
    "runner",
    options.map((entry) => entry.id),
  );
  expect(state.cardInstances[f.target]?.counters?.bug).toBe(2);
  expect(quoteCorpRezCost(state, f.target).canPay).toBe(false);
  const cleared = applyChoices(before, "runner", []);
  expect(quoteCorpRezCost(cleared, f.target).canPay).toBe(true);
  expect(
    getPlayerView(cleared, "runner").publicEvents.at(-1)?.publicPayload
      .counterMutations,
  ).toEqual([
    expect.objectContaining({
      operation: "purge",
      counterType: "bug",
      before: 2,
      after: 0,
    }),
  ]);

  const reports = getPlayerView(state, "runner").publicEvents.at(
    -1,
  )!.publicPayload;
  expect(reports.preservedCounterAmount).toBe(2);
  expect(reports.preservedCardDefinitionIds).toBeUndefined();
  expect(JSON.stringify(reports)).not.toContain(f.target);
});

it("blocks the direct free-rez effect as well as regular rez without blocking the second copy", () => {
  const f = insidiousBugFixture(2);
  const contract = addCorpCardToHqForTest(
    f.state,
    109,
    "bug-free-rez-contract",
  );
  let state = f.state;
  for (const id of f.programs) state = install(state, id);
  state = toCorpTurnFromRunnerMain(onward(pass(start(state))));
  expect(quoteCorpRezCost(state, f.target).canPay).toBe(false);
  const alternatives = getLegalActions(state, "corp").filter(
    (action) => action.type === "play_operation" && action.source === contract,
  );
  expect(alternatives.map((a) => a.payload?.targetCardId)).toEqual([f.other]);
  const rezzed = apply(
    state,
    "corp",
    (a) => a.actionId === alternatives[0]!.actionId,
  );
  expect(rezzed.cardInstances[f.other]?.rezzed).toBe(true);
  expect(rezzed.cardInstances[f.target]?.rezzed).toBe(false);
  expect(rezzed.cardInstances[f.target]?.counters?.bug).toBe(2);
});
