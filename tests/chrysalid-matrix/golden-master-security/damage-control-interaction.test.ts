import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { assertReplay } from "../selective-power-spike/fixture";
import {
  apply,
  attempt,
  choose,
  offer,
  protectionPosition,
  PROTECTOR,
} from "./fixture";

const DAMAGE_CONTROL = 1295;
const DCC_CHOICE = "corp.damage_control.prevent_ice_trash";

it.each(["protect", "pass"] as const)(
  "resolves Golden Master decline through real Damage Control (%s) with no phantom trash",
  (decision) => {
    const f = protectionPosition(8, true);
    const dcc = addRezzedCorpRootForTest(
      f.state,
      DAMAGE_CONTROL,
      "r2",
      "golden_dcc",
    );
    const pending = attempt(f);
    expect(pending.pendingChoice?.installedIceTrashAttempt?.targetId).toBe(
      f.target,
    );
    const deferred = choose(pending, "decline");
    expect(deferred.pendingChoice?.source).toBe(DCC_CHOICE);
    expect(deferred.pendingChoice?.damageControlReaction).toMatchObject({
      afterGoldenMaster: { targetId: f.target },
      iceId: f.target,
    });
    expect(deferred.corp.archives).not.toContain(f.target);
    expect(
      deferred.eventLog.at(-1)?.publicPayload.iceTrashAttemptResult,
    ).not.toBe("trashed");
    expect(getPlayerView(deferred, "runner").pendingChoice).toBeUndefined();
    expect(deferred.corp.credits).toBe(8);
    const resolved = choose(
      deferred,
      decision === "protect" ? `protect:${dcc}` : "pass",
    );
    expect(resolved.pendingChoice).toBeUndefined();
    expect(resolved.corp.archives.includes(f.target)).toBe(decision === "pass");
    expect(resolved.corp.credits).toBe(decision === "protect" ? 4 : 8);
    assertReplay(f.state, resolved);
  },
);

it("resumes each Remote Detonator target and the printed tags only after the two protection windows", () => {
  const f = protectionPosition(8, true);
  const dcc = addRezzedCorpRootForTest(
    f.state,
    DAMAGE_CONTROL,
    "r2",
    "detonator_dcc",
  );
  const event = "golden_dcc_detonator";
  f.state.runner.credits = 10;
  f.state.runner.grip.push(event);
  f.state.cardInstances[event] = {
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
  f.state.runnerTurnFlags = {
    ...f.state.runnerTurnFlags!,
    successfulRunThisTurn: true,
    lastSuccessfulRunServerId: "hq",
  };
  f.state.cardInstances[f.target]!.rezzed = true;
  f.state.cardInstances[f.target]!.faceup = true;
  const second = addRezzedCorpIceForTest(
    f.state,
    491,
    "hq",
    "golden_dcc_second",
  );
  const tags = f.state.runner.tags;
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    ),
  );
  expect(state.pendingChoice?.installedIceTrashAttempt?.targetId).toBe(
    f.target,
  );
  state = choose(state, "decline");
  expect(state.pendingChoice?.source).toBe(DCC_CHOICE);
  expect(state.runner.tags).toBe(tags);
  state = choose(state, `protect:${dcc}`);
  expect(state.pendingChoice?.installedIceTrashAttempt?.targetId).toBe(second);
  expect(state.runner.tags).toBe(tags);
  state = choose(state, "decline");
  expect(state.pendingChoice?.source).toBe(DCC_CHOICE);
  expect(state.corp.archives).not.toContain(second);
  expect(state.runner.tags).toBe(tags);
  state = choose(state, "pass");
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.archives).not.toContain(f.target);
  expect(state.corp.archives.filter((id) => id === second)).toHaveLength(1);
  expect(state.corp.credits).toBe(4);
  expect(state.runner.tags).toBe(tags + 3);
  assertReplay(f.state, state);
});

it.each(["protect", "pass"] as const)(
  "holds the actual Dreff encounter until Damage Control decides (%s)",
  (decision) => {
    let state = toRunnerTurn(onrV1Game(`golden-dcc-dreff-${decision}`));
    state.runner.credits = 20;
    state.corp.credits = 8;
    addRezzedCorpRootForTest(state, 570, "r1", "golden_dcc_dreff");
    const source = addRezzedCorpRootForTest(
      state,
      PROTECTOR,
      "r2",
      "golden_dcc_dreff_protector",
    );
    state.cardInstances[source]!.rezzed = false;
    state.cardInstances[source]!.faceup = false;
    const dcc = addRezzedCorpRootForTest(
      state,
      DAMAGE_CONTROL,
      "r3",
      "golden_dcc_dreff_dcc",
    );
    const ice = addCorpCardToHqForTest(state, 449, "golden_dcc_dreff_wall");
    const ninja = addInstalledRunnerProgramForTest(
      state,
      1189,
      "golden_dcc_dreff_ninja",
    );
    const cloak = addInstalledRunnerProgramForTest(
      state,
      223,
      "golden_dcc_dreff_cloak",
    );
    const original = structuredClone(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    for (let step = 0; step < 8 && !state.pendingChoice; step++) {
      const next =
        getLegalActions(state, "corp").find(
          (a) => a.type === "decline_rez" || a.type === "continue_run",
        ) ??
        getLegalActions(state, "runner").find((a) => a.type === "continue_run");
      if (!next) break;
      state = apply(state, next);
    }
    state = choose(
      state,
      state.pendingChoice!.options.find((o) => o.value === ice)!.id,
    );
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
    state = choose(state, "decline");
    expect(state.pendingChoice?.source).toBe(DCC_CHOICE);
    expect(state.run?.encounteredIceId).toBe(ice);
    expect(state.corp.archives).not.toContain(ice);
    state = choose(state, decision === "pass" ? "pass" : `protect:${dcc}`);
    expect(state.corp.archives.includes(ice)).toBe(decision === "pass");
    if (decision === "protect") expect(state.run?.encounteredIceId).toBe(ice);
    assertReplay(original, state);
  },
);
