import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayGameEvents,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { assertCorpArchivesRootInstallQuote } from "../../game/install/corp-archives-root-install";
import { installCardHost } from "../../game/engine-runtime-internal/runtime-port-bindings";
import type { CardInstanceId, GameState } from "../../../../shared/src/index";
import {
  apply,
  archives,
  archivesById,
  choice,
  clearHq,
  installation,
  installedAgenda,
  offered,
  scored,
} from "../../../../../tests/maintenance-window/restoration-blueprint/fixture";

const offersTarget = (
  state: GameState,
  source: CardInstanceId,
  target: CardInstanceId,
) =>
  getLegalActions(state, "corp").filter(
    (action) =>
      action.source === source && action.payload?.targetCardId === target,
  );

it("obeys the real installed Precision Bribery lock while preserving legal existing-fort recovery", () => {
  const { state, agendaId } = scored();
  const target = archives(state);
  const lock = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 204,
  )!.instanceId;
  state.runner.grip = state.runner.grip.filter((id) => id !== lock);
  state.runner.stack = state.runner.stack.filter((id) => id !== lock);
  state.runner.rig.resources.push(lock);
  state.cardInstances[lock] = {
    ...state.cardInstances[lock]!,
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  };
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const destinations = offersTarget(state, agendaId, target).map(
    (action) => action.payload?.serverId,
  );
  expect(destinations).toContain("hq");
  expect(destinations).not.toContain("new_remote");
  const restored = apply(state, installation(state, agendaId, target, "hq"));
  expect(restored.corp.archives).not.toContain(target);
  expect(restored.corp.servers.find(({ id }) => id === "hq")!.root).toContain(target);
  expect(restored.cardInstances[target]!.zone).toEqual({ side: "corp", zone: "serverRoot", serverId: "hq" });
  expect(restored.cardInstances[agendaId]!.counters?.rebuild).toBe(2);
  expect(validateGameState(restored)).toEqual({ ok: true, errors: [] });

});
it("never activates the scored source during a real run window", () => {
  const { state: before, agendaId } = scored();
  const ice = moveCorpCardToHq(before, 589);
  let state = apply(
    before,
    offered(
      before,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === ice &&
        action.payload?.serverId === "hq",
    ),
  );
  archives(state);
  clearHq(state);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    ),
  );
  expect(state.run).toBeDefined();
  expect(
    [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ].some((action) => action.source === agendaId),
  ).toBe(false);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});
it("keeps normal Doom install randomness and its real replay provenance", () => {
  const { state: before, agendaId } = scored();
  const target = archives(before);
  before.purgeableRunnerVirusCounters = { corp: { doom: 1 } };
  expect(validateGameState(before)).toEqual({ ok: true, errors: [] });
  const action = installation(before, agendaId, target);
  expect(action.corpArchivesRootInstallQuote!.normalRezCostQuote.complete).toBe(
    false,
  );
  const after = apply(before, action);
  expect(after.randomCounter).toBe(before.randomCounter + 1);
  expect(after.randomDrawRecords).toHaveLength(
    before.randomDrawRecords.length + 1,
  );
  expect(after.randomDrawRecords.at(-1)!.purpose).toEqual([
    14,
    expect.any(Number),
    before.stateVersion,
    target,
    0,
  ]);
  expect(after.eventLog.at(-1)!.publicPayload).not.toHaveProperty(
    "proteusDoomInstallRolls",
  );
  expect(after.cardInstances[agendaId]!.counters?.rebuild).toBe(2);
  const replay = replayGameEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(hashState(replay.state)).toBe(hashState(after));
});

it("steals the actual agenda through a legal remote run and never awards its scoring counters", () => {
  const { state: installed, agendaId } = installedAgenda();
  clearHq(installed);
  const zone = installed.cardInstances[agendaId]!.zone;
  if (zone.side !== "corp" || zone.zone !== "serverRoot")
    throw Error("Expected installed agenda");
  let state = toRunnerTurnFromCorpMain(installed);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (action) =>
        action.type === "start_run" &&
        action.payload?.serverId === zone.serverId,
    ),
  );
  for (
    let index = 0;
    index < 15 &&
    !getLegalActions(state, "runner").some(
      (action) => action.type === "steal_agenda",
    );
    index++
  ) {
    const actions = [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ].filter(
      (action) =>
        action.type === "continue_run" ||
        action.type === "decline_rez" ||
        action.type === "access_card",
    );
    expect(actions).toHaveLength(1);
    state = apply(state, actions[0]!);
  }
  expect(state.run?.accessedCardId).toBe(agendaId);
  state = apply(
    state,
    offered(state, "runner", (action) => action.type === "steal_agenda"),
  );
  expect(state.runner.scoreArea.filter((id) => id === agendaId)).toHaveLength(1);
  expect(state.corp.servers.flatMap(({ root }) => root)).not.toContain(agendaId);
  expect(state.cardInstances[agendaId]).toMatchObject({
    owner: "corp", zone: { side: "runner", zone: "scoreArea" },
  });
  expect(state.cardInstances[agendaId]!.counters?.rebuild ?? 0).toBe(0);
  expect(
    getLegalActions(state, "corp").some((action) => action.source === agendaId),
  ).toBe(false);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});

it.each([589, 588, 596])(
  "excludes an Archives target of forbidden type %i",
  (definitionId) => {
    const { state, agendaId } = scored();
    const target = archives(state, definitionId);
    expect(offersTarget(state, agendaId, target)).toEqual([]);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);
it.each([0, 1])(
  "requires one action while the source has %i clicks",
  (clicks) => {
    const { state, agendaId } = scored();
    const target = archives(state);
    state.corp.clicks = clicks;
    expect(offersTarget(state, agendaId, target).length > 0).toBe(clicks === 1);
  },
);
it.each([0, 1])(
  "requires a source counter while it has %i counters",
  (amount) => {
    const { state, agendaId } = scored();
    const target = archives(state);
    state.cardInstances[agendaId]!.counters = { rebuild: amount };
    expect(offersTarget(state, agendaId, target).length > 0).toBe(amount === 1);
  },
);
it("can use the final source counter without replenishing it", () => {
  const { state, agendaId } = scored();
  const target = archives(state);
  state.cardInstances[agendaId]!.counters = { rebuild: 1 };
  const after = choice(
    apply(state, installation(state, agendaId, target)),
    "decline",
  );
  expect(after.cardInstances[agendaId]!.counters?.rebuild).toBe(0);
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  expect(
    getLegalActions(after, "corp").some((action) => action.source === agendaId),
  ).toBe(false);
});
it("never offers the source outside its owner's main action phase", () => {
  const { state, agendaId } = scored();
  archives(state);
  clearHq(state);
  const runner = toRunnerTurnFromCorpMain(state);
  expect(
    [
      ...getLegalActions(runner, "corp"),
      ...getLegalActions(runner, "runner"),
    ].some((action) => action.source === agendaId),
  ).toBe(false);
});
it.each([0, 1])(
  "allows ordinary node installation at %i credits and leaves unaffordable optional rez unavailable",
  (credits) => {
    const { state, agendaId } = scored();
    const target = archives(state, 594);
    state.corp.credits = credits;
    const installed = apply(
      state,
      installation(state, agendaId, target, "new_remote"),
    );
    expect(installed.corp.credits).toBe(credits);
    expect(installed.pendingChoice?.options.map((option) => option.id)).toEqual(
      credits ? ["rez", "decline"] : ["decline"],
    );
    const after = choice(installed, credits ? "rez" : "decline");
    expect(after.corp.credits).toBe(credits ? 3 : 0);
    expect(after.cardInstances[target]!.rezzed).toBe(Boolean(credits));
  },
);
it.each([2, 3])(
  "requires and pays the ordinary mandatory region installation cost at %i credits",
  (credits) => {
    const { state, agendaId } = scored();
    const target = archives(state, 24);
    state.corp.credits = credits;
    const actions = offersTarget(state, agendaId, target);
    expect(actions.length > 0).toBe(credits === 3);
    if (credits === 3) {
      const after = apply(state, installation(state, agendaId, target));
      expect(after.corp.credits).toBe(0);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
      expect(after.cardInstances[target]!.rezzed).toBe(true);
      expect(after.pendingChoice).toBeUndefined();
      expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    }
  },
);
it.each([1, 2])(
  "can rez normally after declining the immediate offer with %i action(s) before installation",
  (clicks) => {
    const { state, agendaId } = scored();
    const target = archives(state, 594);
    state.corp.clicks = clicks;
    state.corp.credits = 1;
    const installed = apply(
      state,
      installation(state, agendaId, target, "new_remote"),
    );
    const declined = choice(installed, "decline");
    const normalRez = offered(
      declined,
      "corp",
      (action) => action.type === "rez_card" && action.source === target,
    );
    const after = apply(declined, normalRez);
    const immediate = choice(installed, "rez");
    expect(after.cardInstances[target]!.rezzed).toBe(true);
    expect(after.corp.clicks).toBe(clicks - 1);
    expect(after.corp.credits).toBe(immediate.corp.credits);
    expect(after.cardInstances[agendaId]!.counters?.rebuild).toBe(2);
    expect(after.pendingChoice).toBeUndefined();
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  },
);
it("does not place a Node into a central or an occupied one-slot remote", () => {
  const { state: before, agendaId } = scored();
  const occupant = moveCorpCardToHq(before, 588);
  const state = apply(
    before,
    offered(
      before,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === occupant &&
        action.payload?.serverId === "new_remote",
    ),
  );
  const target = archives(state, 594);
  const zone = state.cardInstances[occupant]!.zone;
  if (zone.side !== "corp" || zone.zone !== "serverRoot")
    throw Error("Expected root occupant");
  const targets = offersTarget(state, agendaId, target).map(
    (action) => action.payload?.serverId,
  );
  expect(targets).toEqual(["new_remote"]);
  expect(targets).not.toContain(zone.serverId);
});
it.each([false, true])(
  "pays the native recovery before Unique cleanup and keeps the selected copy: keep new %s",
  (keepNew) => {
    const { state: before, agendaId } = scored();
    const first = moveCorpCardToHq(before, 29);
    let state = apply(
      before,
      offered(
        before,
        "corp",
        (action) =>
          action.type === "install_card" &&
          action.source === first &&
          action.payload?.serverId === "new_remote",
      ),
    );
    const second = Object.values(state.cardInstances).find(
      (card) => card.definitionId === 29 && card.instanceId !== first,
    )!.instanceId;
    archivesById(state, second);
    const initial = structuredClone(state),
      recovery = offersTarget(state, agendaId, second)[0]!;
    expect(recovery).toBeDefined();
    state = apply(state, recovery);
    expect(state.corp.clicks).toBe(initial.corp.clicks - 1);
    expect(state.cardInstances[agendaId]!.counters?.rebuild).toBe(2);
    expect(state.pendingChoice?.source).toBe("rules.unique_cleanup");
    const retained = keepNew ? second : first,
      removed = keepNew ? first : second;
    const option = state.pendingChoice!.options.find(
      (o) => o.value === retained,
    )!;
    state = choice(state, option.id);
    expect(state.corp.archives).toContain(removed);
    expect(state.cardInstances[retained]!.zone.zone).toBe("serverRoot");
    if (keepNew) {
      expect(state.pendingChoice?.source).toBe(
        "corp.archives_root_install_rez",
      );
      state = choice(state, "decline");
    } else expect(state.pendingChoice).toBeUndefined();
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it.each(["decline", "rez"])(
  "replays the genuine install and %s continuation deterministically",
  (option) => {
    const { state: before, agendaId } = scored();
    const target = archives(before);
    const installed = apply(before, installation(before, agendaId, target));
    const after = choice(installed, option);
    const replay = replayGameEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.errors).toEqual([]);
    expect(hashState(replay.state)).toBe(hashState(after));
    expect(after.randomCounter).toBe(before.randomCounter);
  },
);

it("keeps the post-install root, payment quote and hand hidden from the Runner", () => {
  const { state, agendaId } = scored();
  const target = archives(state);
  const after = apply(state, installation(state, agendaId, target));
  expect(after.corp.archives).not.toContain(target);
  expect(after.cardInstances[target]!.zone).toEqual({ side: "corp", zone: "serverRoot", serverId: "hq" });
  const corp = getPlayerView(after, "corp");
  expect(corp.servers.find(({ id }) => id === "hq")!.root[0]).toMatchObject({
    instanceId: target, definitionId: state.cardInstances[target]!.definitionId, known: true,
  });
  const runner = getPlayerView(after, "runner");
  expect(corp.pendingChoice?.continuation?.family).toBe(
    "corp_archives_root_install_rez",
  );
  expect(
    corp.pendingChoice?.options[0]?.corpArchivesRootRezQuote?.targetCardId,
  ).toBe(target);
  expect(runner.pendingChoice).toBeUndefined();
  const roots = runner.servers.find((server) => server.id === "hq")!.root;
  expect(roots).toHaveLength(1);
  const root = roots[0]!;
  expect(root.instanceId).not.toBe(target);
  expect(root.known).toBe(false);
  expect(root.definitionId).toBeUndefined();
  expect(JSON.stringify(runner)).not.toContain("corp-archives-root-install-v1");
  expect(JSON.stringify(runner)).not.toContain("regularCreditsAvailable");
});

it.each([
  "source",
  "target",
  "definition",
  "cost",
  "version",
  "capability",
  "missing",
])(
  "rejects an internally drifted %s install certificate before mutation",
  (field) => {
    const { state, agendaId } = scored();
    const target = archives(state);
    const action = structuredClone(installation(state, agendaId, target));
    const quote = action.corpArchivesRootInstallQuote!;
    if (field === "source") quote.sourceCardInstanceId = target;
    if (field === "target") quote.targetCardInstanceId = agendaId;
    if (field === "definition") quote.targetDefinitionId = 594;
    if (field === "cost") quote.normalInstallCredits = 9;
    if (field === "version") quote.expiresAtStateVersion--;
    if (field === "capability")
      quote.sourceCapabilityKey = "another_capability";
    if (field === "missing") delete action.corpArchivesRootInstallQuote;
    const before = hashState(state);
    expect(() =>
      assertCorpArchivesRootInstallQuote(installCardHost(state), action),
    ).toThrow(/ARCHIVES_INSTALL/);
    expect(hashState(state)).toBe(before);
  },
);

it("offers each scored copy independently and consumes only the chosen source", () => {
  const { state: before, agendaId } = scored();
  const second = Object.values(before.cardInstances).find(
    (card) =>
      card.definitionId === 646 &&
      !before.corp.scoreArea.includes(card.instanceId),
  )!.instanceId;
  archivesById(before, second);
  before.corp.archives = before.corp.archives.filter((id) => id !== second);
  before.corp.hq.push(second);
  before.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  let state = apply(
    before,
    offered(
      before,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === second &&
        action.payload?.serverId === "new_remote",
    ),
  );
  state.cardInstances[second]!.advancementCounters = 5;
  state = apply(
    state,
    offered(
      state,
      "corp",
      (action) => action.type === "score_agenda" && action.source === second,
    ),
  );
  expect(agendaId).not.toBe(second);
  expect(state.cardInstances[agendaId]!.definitionId).toBe(state.cardInstances[second]!.definitionId);
  const target = archives(state);
  expect(offersTarget(state, agendaId, target).length).toBeGreaterThan(0);
  expect(offersTarget(state, second, target).length).toBeGreaterThan(0);
  const after = choice(
    apply(state, installation(state, second, target)),
    "decline",
  );
  expect(after.corp.archives).not.toContain(target);
  expect(after.corp.servers.find(({ id }) => id === "hq")!.root).toContain(target);
  expect(after.corp.scoreArea).toEqual(expect.arrayContaining([agendaId, second]));
  expect(after.cardInstances[agendaId]!.counters?.rebuild).toBe(3);
  expect(after.cardInstances[second]!.counters?.rebuild).toBe(2);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
});

it("runs two real Sterdroid recoveries through the same exact scored source", () => {
  const { state: before, agendaId } = scored();
  const ice = moveCorpCardToHq(before, 589);
  before.corp.hq = before.corp.hq.filter((id) => id !== ice);
  before.corp.servers.find((server) => server.id === "hq")!.ice.push(ice);
  before.cardInstances[ice] = {
    ...before.cardInstances[ice]!,
    zone: { side: "corp", zone: "serverIce", serverId: "hq" },
    rezzed: true,
    faceup: true,
  };
  const target = archives(before);
  expect(validateGameState(before)).toEqual({ ok: true, errors: [] });
  let state = choice(
    apply(before, installation(before, agendaId, target)),
    "rez",
  );
  state = apply(
    state,
    offered(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === target &&
        action.payload?.targetCardId === ice,
    ),
  );
  expect(state.corp.archives).toContain(target);
  expect(state.cardInstances[target]!.faceup).toBe(true);
  state = choice(apply(state, installation(state, agendaId, target)), "rez");
  expect(state.cardInstances[agendaId]!.counters?.rebuild).toBe(1);
  expect(state.cardInstances[target]!.rezzed).toBe(true);
  expect(state.corp.clicks).toBe(before.corp.clicks - 2);
  expect(state.corp.credits).toBe(before.corp.credits - 3);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayGameEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it.each([
  "cost",
  "source",
  "target",
  "counter_exhausted",
  "wrong_option",
  "wrong_choice",
])(
  "revalidates the actual optional rez continuation against %s",
  (mutation) => {
    const { state, agendaId } = scored();
    const target = archives(state);
    const installed = apply(state, installation(state, agendaId, target));
    if (mutation === "cost")
      installed.pendingChoice!.options[0]!.corpArchivesRootRezQuote!.costs = [
        { credits: 7 },
      ];
    if (mutation === "source")
      installed.cardInstances[agendaId]!.controller = "runner";
    if (mutation === "target")
      installed.cardInstances[target]!.controller = "runner";
    if (mutation === "counter_exhausted")
      installed.cardInstances[agendaId]!.counters = { rebuild: 0 };
    const before = hashState(installed);
    const action = offered(
      installed,
      "corp",
      (entry) => entry.type === "resolve_choice",
    );
    const result = applyAction(installed, {
      matchId: installed.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: installed.stateVersion,
      selectedChoices: {
        choiceId:
          mutation === "wrong_choice"
            ? "wrong"
            : installed.pendingChoice!.choiceId,
        selectedOptionIds: [
          mutation === "wrong_option" ? "not_offered" : "rez",
        ],
      },
    });
    expect(result.ok).toBe(mutation === "counter_exhausted");
    expect(hashState(installed)).toBe(before);
  },
);

it.each(["owner", "controller", "zone", "faceup"])(
  "fails closed when the Archives target's %s changes",
  (field) => {
    const { state, agendaId } = scored();
    const target = archives(state);
    const action = installation(state, agendaId, target);
    if (field === "owner") state.cardInstances[target]!.owner = "runner";
    if (field === "controller")
      state.cardInstances[target]!.controller = "runner";
    if (field === "zone")
      state.cardInstances[target]!.zone = { side: "corp", zone: "hq" };
    if (field === "faceup") state.cardInstances[target]!.faceup = false;
    const before = hashState(state);
    expect(() =>
      assertCorpArchivesRootInstallQuote(installCardHost(state), action),
    ).toThrow(/ARCHIVES_INSTALL_TARGET_DRIFT/);
    expect(hashState(state)).toBe(before);
  },
);
it("rejects stale submissions and opposite-side submissions without consuming a marker", () => {
  const { state, agendaId } = scored();
  const target = archives(state);
  const action = installation(state, agendaId, target);
  const before = hashState(state);
  for (const submission of [
    { side: "corp" as const, clientKnownStateVersion: state.stateVersion - 1 },
    { side: "runner" as const, clientKnownStateVersion: state.stateVersion },
  ])
    expect(
      applyAction(state, {
        matchId: state.matchId,
        actionId: action.actionId,
        ...submission,
      }).ok,
    ).toBe(false);
  expect(hashState(state)).toBe(before);
});
