import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addAllAtOnceGripCard,
  activateAllAtOnce,
  advanceAllAtOnceRun,
} from "../../../packages/engine/src/test-fixtures/all-at-once-fixture";
import { prohibitServerRunsUntilTurnEnd } from "../../../packages/engine/src/game/run/server-run-start-restrictions";
import { createRemote } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  evaluateRunStartEligibility,
  assertRunStartEligible,
} from "../../../packages/engine/src/game/run/run-start-eligibility";
import {
  fixture,
  main,
  accessSource,
  finishRun,
  apply,
  offer,
  assertReplay,
} from "./fixture";

const cases = [
  ["hq", "hq", false],
  ["rd", "rd", false],
  ["archives", "archives", false],
  ...(["hq", "rd", "r1"] as const).flatMap((server) =>
    ([false, true] as const).map(
      (rezzed) => ["installed", server, rezzed] as const,
    ),
  ),
] as const;
it.each(cases)(
  "access from %s at %s (rezzed=%s) binds only that fort until turn end",
  (zone, serverId, rezzed) => {
    const f = fixture(zone, serverId, rezzed);
    const before = structuredClone(f.state);
    expect(f.state.turnServerRunRestrictions).toBeUndefined();
    if (!rezzed) {
      const view = getPlayerView(f.state, "runner");
      expect(JSON.stringify(view)).not.toContain("Remote Retinal Scan");
      expect(JSON.stringify(view.publicEvents)).not.toContain(f.source);
    }
    const stale = offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    );
    let state = accessSource(f);
    expect(state.run).toBeDefined();
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.runner.credits).toBe(before.runner.credits);
    expect(state.turnServerRunRestrictions).toEqual([
      expect.objectContaining({
        serverId,
        sourceCardInstanceId: f.source,
        sourceDefinitionId: 1017,
        turnSerial: state.turnSerial,
      }),
    ]);
    for (const side of ["corp", "runner"] as const) {
      const status = getPlayerView(state, side).servers.find(
        (s) => s.id === serverId,
      )!.statuses;
      expect(status).toContainEqual(
        expect.objectContaining({
          kind: "run_prohibited",
          reason: "access_prohibition_until_turn_end",
          sourceTitle: "Remote Retinal Scan",
        }),
      );
      expect(JSON.stringify(status)).not.toContain(f.source);
      const effect = getPlayerView(state, side)
        .publicEvents.at(-1)!
        .publicPayload.resolvedEffects!.find(
          (e) => e.kind === "prohibit_server_run",
        )!;
      expect(effect).toMatchObject({
        effectId: expect.any(Number),
        serverId,
        reason: "until_turn_end",
        sourceDefinitionId: 1017,
      });
      expect(effect.sourceCardInstanceId).toBeUndefined();
    }
    state = finishRun(state, zone === "archives" ? undefined : f.source);
    expect(state.run).toBeUndefined();
    expect(evaluateRunStartEligibility(state, serverId).allowed).toBe(false);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "start_run" && a.payload?.serverId === serverId,
      ),
    ).toBe(false);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "start_run" && a.payload?.serverId !== serverId,
      ),
    ).toBe(true);
    if (zone !== "archives") {
      expect(state.corp.archives).toContain(f.source);
      expect(state.runner.credits).toBe(before.runner.credits - 1);
    }
    const unchanged = hashState(state);
    for (const version of [before.stateVersion, state.stateVersion]) {
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: stale.actionId,
          clientKnownStateVersion: version,
        }).ok,
      ).toBe(false);
      expect(hashState(state)).toBe(unchanged);
    }
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    expect(state.turnServerRunRestrictions).toBeUndefined();
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = toRunnerTurnFromCorpMain(state);
    expect(evaluateRunStartEligibility(state, serverId).allowed).toBe(true);
    assertReplay(before, state);
  },
);

it("continues all three accesses after source trash, while events and prepaid activation reject the fort", () => {
  const f = fixture("rd", "rd");
  const program = addAllAtOnceGripCard(f.state, 701, "multiaccess_program");
  const event = addAllAtOnceGripCard(f.state, 306, "run_event");
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === program,
    ),
  );
  const before = structuredClone(state);
  const eventOffer = offer(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === event &&
      a.payload?.serverId === "rd",
  );
  const activatedOffer = offer(
    state,
    "runner",
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === program &&
      a.payload?.serverId === "rd",
  );
  state = advanceAllAtOnceRun(activateAllAtOnce(state, "rd", program));
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  expect(state.run?.accessedCardId).toBe(f.source);
  expect(state.run?.breach?.queue).toHaveLength(3);
  const sameTurn = state.turnSerial;
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  expect(state.run).toBeDefined();
  state = finishRun(state);
  const accesses = state.eventLog
    .slice(before.eventLog.length)
    .filter((e) => e.publicPayload.actionType === "access_card");
  expect(accesses).toHaveLength(3);
  expect(state.turnServerRunRestrictions?.[0]?.turnSerial).toBe(sameTurn);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === program,
    ),
  );
  const offers = getLegalActions(state, "runner");
  for (const [type, source] of [
    ["play_event", event],
    ["activated_card_ability", program],
  ] as const) {
    expect(
      offers.some(
        (a) =>
          a.type === type &&
          a.source === source &&
          a.payload?.serverId === "rd",
      ),
    ).toBe(false);
    expect(
      offers.some(
        (a) =>
          a.type === type &&
          a.source === source &&
          a.payload?.serverId === "hq",
      ),
    ).toBe(true);
  }
  for (const stale of [eventOffer, activatedOffer]) {
    const hash = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: stale.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(hash);
    expect(state.cardInstances[program]!.maintenance).toBeUndefined();
  }
  expect(() => assertRunStartEligible(state, "rd")).toThrow("until turn end");
  assertReplay(before, state);
});

it("deduplicates a resolved source binding and rejects missing fort context", () => {
  const f = fixture("hq", "hq"),
    state = accessSource(f);
  const binding = state.turnServerRunRestrictions![0]!;
  prohibitServerRunsUntilTurnEnd(state, binding);
  expect(state.turnServerRunRestrictions).toHaveLength(1);
  expect(() =>
    prohibitServerRunsUntilTurnEnd(state, { ...binding, serverId: "r99" }),
  ).toThrow("bound source, fort and turn");
  expect(state.turnServerRunRestrictions).toHaveLength(1);
});

it("does not trigger merely by exposing the source", () => {
  const f = fixture();
  f.state.cardInstances[f.source]!.faceup = true;
  expect(evaluateRunStartEligibility(f.state, f.serverId).allowed).toBe(true);
  expect(f.state.turnServerRunRestrictions).toBeUndefined();
});

it("binds a redirected HQ breach, not the attacked Archives", () => {
  const f = fixture("hq", "hq");
  const source = addAllAtOnceGripCard(f.state, 274, "redirect_program");
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    ),
  );
  const before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === source,
    ),
  );
  expect(state.run).toMatchObject({
    attackedServerId: "archives",
    accessServerOverride: "hq",
    breach: { serverId: "hq" },
  });
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  expect(state.run?.accessedCardId).toBe(f.source);
  expect(state.turnServerRunRestrictions).toEqual([
    expect.objectContaining({ serverId: "hq" }),
  ]);
  state = finishRun(state, f.source);
  expect(evaluateRunStartEligibility(state, "hq").allowed).toBe(false);
  expect(evaluateRunStartEligibility(state, "archives").allowed).toBe(true);
  assertReplay(before, state);
});

it("does not transfer a collapsed fort's restriction to a later fort with the same ID", () => {
  const f = main();
  let state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "new_remote",
    ),
  );
  state = toRunnerTurnFromCorpMain(state);
  const before = structuredClone(state);
  state = accessSource({ state, source: f.source, serverId: "r1" });
  expect(state.turnServerRunRestrictions).toHaveLength(1);
  state = finishRun(state, f.source);
  expect(state.corp.servers.some((s) => s.id === "r1")).toBe(false);
  expect(state.turnServerRunRestrictions ?? []).toHaveLength(0);
  assertReplay(before, state);
  const replacement = createRemote(state);
  expect(replacement.id).toBe("r1");
  expect(evaluateRunStartEligibility(state, replacement.id).allowed).toBe(true);
});
