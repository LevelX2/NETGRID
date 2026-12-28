import {
  toRunnerTurn,
  onrV1Game,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import type { GameState } from "../../../packages/shared/src/index";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  assertReplay,
  breaks,
  finishTrace,
  spikeFixture,
} from "../selective-power-spike/fixture";
import {
  apply,
  choose,
  offer,
  attempt,
  protectionPosition,
  recoveryPosition,
  recoveryOffers,
  PROTECTOR,
} from "./fixture";

function protectionOption(
  state: GameState,
  source: string,
  target: string,
  kind: "rez_installed_ice_protector" | "prevent_installed_ice_trash",
) {
  return state.pendingChoice!.options.find(
    (o) =>
      o.metadata?.optionKind === kind &&
      o.metadata?.sourceCardInstanceId === source &&
      o.metadata?.targetCardInstanceId === target,
  )!.id;
}

it("rests unrezzed until a real attempt, may rez for zero, protects the exact still-installed ICE for three credits", () => {
  const f = protectionPosition();
  let state = attempt(f);
  expect(state.pendingChoice?.side).toBe("corp");
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  expect(state.corp.archives).not.toContain(f.target);
  const premature = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: offer(state, "corp", (a) => a.type === "resolve_choice").actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [`prevent:${f.source}`],
    },
  });
  expect(premature.ok).toBe(false);
  state = choose(
    state,
    protectionOption(state, f.source, f.target, "rez_installed_ice_protector"),
  );
  expect(state.corp.credits).toBe(3);
  expect(state.cardInstances[f.source]!.rezzed).toBe(true);
  state = choose(
    state,
    protectionOption(state, f.source, f.target, "prevent_installed_ice_trash"),
  );
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.credits).toBe(0);
  expect(state.corp.servers.find((s) => s.id === "hq")?.ice).toContain(
    f.target,
  );
  expect(state.cardInstances[f.target]!.rezzed).toBe(false);
  expect(state.corp.archives).not.toContain(f.target);
  assertReplay(f.state, state);
});

it("denies prevention one credit short even after legal free rez; a declined rezzed window applies actual trash", () => {
  let f = protectionPosition(2);
  let state = attempt(f);
  state = choose(
    state,
    protectionOption(state, f.source, f.target, "rez_installed_ice_protector"),
  );
  expect(state.corp.credits).toBe(2);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.archives).toContain(f.target);
  f = protectionPosition(3, true);
  state = choose(attempt(f), "decline");
  expect(state.corp.archives).toContain(f.target);
  expect(state.corp.credits).toBe(3);
  assertReplay(f.state, state);
});

it("pays one action and one credit to select one actual Archives ICE and reveals only that card", () => {
  const f = recoveryPosition(1);
  const initialClicks = f.state.corp.clicks;
  const opened = apply(f.state, recoveryOffers(f.state, f.source)[0]!);
  expect(opened.corp.clicks).toBe(initialClicks - 1);
  expect(opened.corp.credits).toBe(0);
  expect(opened.pendingChoice?.options.map((x) => x.value)).toEqual([f.ice]);
  const seen = getPlayerView(opened, "runner");
  expect(seen.pendingChoice).toBeUndefined();
  const recovered = choose(opened, opened.pendingChoice!.options[0]!.id);
  expect(recovered.corp.hq).toContain(f.ice);
  expect(recovered.corp.archives).not.toContain(f.ice);
  expect(recovered.corp.archives).toContain(f.other);
  expect(
    recovered.eventLog.at(-1)?.publicPayload.archivesRevealDefinitionIds,
  ).toBe("491");
  const noCredit = recoveryPosition(0);
  expect(recoveryOffers(noCredit.state, noCredit.source)).toEqual([]);
  assertReplay(f.state, recovered);
});

it("does not react to C037 unavoidable trash after a real paid break, trace and encounter exit", () => {
  const f = spikeFixture();
  const protector = addRezzedCorpRootForTest(
    f.encountered,
    PROTECTOR,
    "r1",
    "spike_golden",
  );
  let s = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
  s = choose(s, f.source);
  s = finishTrace(s, 1, 0);
  s = apply(s, breaks(s, f.breaker)[0]!);
  const funds = s.corp.credits;
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "continue_run"),
  );
  expect(s.pendingChoice?.source).not.toBe(
    "corp.installed_ice_trash_protection",
  );
  expect(s.corp.credits).toBe(funds);
  expect(s.corp.archives).toContain(f.ice);
  expect(s.cardInstances[protector]!.rezzed).toBe(true);
  expect(s.corpActionDebt?.forgoActionsPending).toBe(1);
});

it("treats each ICE in a real Remote Detonator as its own attempt, then resumes the tag packet once", () => {
  const f = protectionPosition(3, true);
  const state = f.state;
  const event = "golden_detonator_event";
  state.runner.credits = 10;
  state.runner.grip.push(event);
  state.cardInstances[event] = {
    instanceId: event,
    definitionId: 179,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    rezzed: false,
    faceup: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runnerTurnFlags = {
    ...state.runnerTurnFlags!,
    successfulRunThisTurn: true,
    lastSuccessfulRunServerId: "hq",
  };
  state.cardInstances[f.target]!.rezzed = true;
  state.cardInstances[f.target]!.faceup = true;
  const second = addRezzedCorpIceForTest(state, 491, "hq", "golden_second");
  const tags = state.runner.tags;
  const pending = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    ),
  );
  expect(pending.runner.tags).toBe(tags);
  expect(pending.pendingChoice?.installedIceTrashAttempt?.targetId).toBe(
    f.target,
  );
  const protectedFirst = choose(
    pending,
    protectionOption(
      pending,
      f.source,
      f.target,
      "prevent_installed_ice_trash",
    ),
  );
  expect(protectedFirst.pendingChoice).toBeUndefined();
  expect(protectedFirst.runner.tags).toBe(tags + 3);
  expect(protectedFirst.corp.credits).toBe(0);
  expect(protectedFirst.corp.archives).toContain(second);
  expect(protectedFirst.corp.archives).not.toContain(f.target);
  assertReplay(state, protectedFirst);
});

it("may rez during an actual Dr. Dreff temporary ICE trash but cannot protect the uninstalled ICE", () => {
  let state = toRunnerTurn(onrV1Game("cm-c008-dreff"));
  state.runner.credits = 20;
  state.corp.credits = 6;
  addRezzedCorpRootForTest(state, 570, "r1", "golden_dreff");
  const source = addRezzedCorpRootForTest(
    state,
    PROTECTOR,
    "r2",
    "golden_dreff_protector",
  );
  state.cardInstances[source]!.rezzed = false;
  state.cardInstances[source]!.faceup = false;
  const ice = addCorpCardToHqForTest(state, 449, "golden_dreff_wall");
  const ninja = addInstalledRunnerProgramForTest(
    state,
    1189,
    "golden_dreff_ninja",
  );
  const cloak = addInstalledRunnerProgramForTest(
    state,
    223,
    "golden_dreff_cloak",
  );
  const initial = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  for (let step = 0; step < 8 && !state.pendingChoice; step += 1) {
    const pass = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez" || a.type === "continue_run",
    );
    const proceed =
      pass ??
      getLegalActions(state, "runner").find((a) => a.type === "continue_run");
    if (!proceed) break;
    state = apply(state, proceed);
  }
  expect(state.pendingChoice?.options.some((o) => o.value === ice)).toBe(true);
  state = choose(
    state,
    state.pendingChoice!.options.find((o) => o.value === ice)!.id,
  );
  expect(state.cardInstances[ice]?.zone).toMatchObject({
    side: "special",
    zone: "set_aside",
  });
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "trigger_ability" &&
        a.source === ninja &&
        a.costs.some((c) => c.trashInstalledCardId === cloak),
    ),
  );
  expect(state.pendingChoice?.installedIceTrashAttempt).toMatchObject({
    temporary: true,
    targetId: ice,
  });
  expect(
    state.pendingChoice?.options
      .map((o) => o.metadata?.optionKind ?? o.value)
      .sort(),
  ).toEqual(["decline", "rez_installed_ice_protector"]);
  state = choose(
    state,
    protectionOption(state, source, ice, "rez_installed_ice_protector"),
  );
  expect(state.cardInstances[source]?.rezzed).toBe(true);
  expect(state.corp.credits).toBe(6);
  expect(state.runner.heap).toContain(cloak);
  expect(state.corp.archives.filter((id) => id === ice)).toHaveLength(1);
  expect(state.specialZones?.setAside).not.toContain(ice);
  expect(state.pendingChoice?.source).not.toBe(
    "corp.installed_ice_trash_protection",
  );
  assertReplay(initial, state);
});
