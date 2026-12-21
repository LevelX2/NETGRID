import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
} from "../../index";
import {
  base,
  encounter,
  resolve,
  approachNext,
  apply,
  offer,
  choose,
  assertReplay,
  withCreditAmount,
  FOOTBRIDGE,
} from "../../../../../tests/maintenance-window/emergency-footbridge/fixture";
import {
  putCorpIceOnServer,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { prepareNextInnerIceRezDiscount } from "../../mechanics/next-approach-rez-discount";
import { effectiveIceRunSubroutines } from "../../game/run/effective-ice-run-subroutines";
import { definitionFor } from "../../game/state/card-server-lookup";
import {
  encounterChain,
  continueRun,
  currentCondition,
} from "../../../../../tests/maintenance-window/auditor/fixture";

it.each([true, false])(
  "replaces Footbridge's executed passage with its bypassed neighbour before Auditor (rezzed=%s)",
  (rezzed) => {
    const f = encounterChain([1250, FOOTBRIDGE], {
      unrezzed: rezzed ? [] : [1],
    });
    let state = continueRun(f.state);
    expect(state.corp.credits).toBe(f.state.corp.credits + 3);
    expect(state.run!.lastIcePassage).toMatchObject({
      iceId: f.iceIds[2],
      kind: "encounter",
      passageNumber: 1,
      executedSubroutineCount: 1,
    });
    state = continueRun(state);
    expect(state.run!.lastIcePassage).toMatchObject({
      iceId: f.iceIds[1],
      kind: "bypassed",
      passageNumber: 2,
      executedSubroutineCount: 0,
    });
    expect(state.run!.nextApproachBypasses).toBeUndefined();
    expect(state.run!.encounteredIceId).toBeUndefined();
    state = continueRun(state);
    expect(state.run!.encounteredIceId).toBe(f.source);
    expect(currentCondition(state)).toMatchObject({
      status: "not_met",
      passageNumber: 2,
      assumption: "current_encounter",
    });
    const grip = state.runner.grip.length;
    state = continueRun(state);
    expect(state.runner.grip).toHaveLength(grip - 1);
    expect(state.run!.position.kind).toBe("server");
    expect(state.run!.lastIcePassage).toMatchObject({
      iceId: f.source,
      kind: "encounter",
      passageNumber: 3,
      executedSubroutineCount: 2,
    });
    assertReplay(f.before, state);
  },
);

it.each([true, false])(
  "couples income to one next-approach bypass (target rezzed=%s), without leaking its identity",
  (rezzed) => {
    const f = encounter({ rezzed });
    const credits = f.state.corp.credits,
      runnerCredits = f.state.runner.credits;
    const scheduled = resolve(f.state);
    expect(scheduled.corp.credits).toBe(credits + 3);
    expect(scheduled.runner.credits).toBe(runnerCredits);
    expect(scheduled.run!.nextApproachBypasses).toEqual([
      {
        sourceCardInstanceId: f.source,
        sourceDefinitionId: FOOTBRIDGE,
        targetIceId: f.target,
        serverId: "hq",
      },
    ]);
    const passed = approachNext(scheduled);
    expect(passed.run!.position.kind).toBe("server");
    expect(passed.run!.nextApproachBypasses).toBeUndefined();
    expect(passed.run!.encounteredIceId).toBeUndefined();
    expect(passed.run!.resolvedSubroutineIndexes).toEqual([]);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(passed, side).publicEvents.slice(
        f.state.eventLog.length,
      );
      const bypass = events
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .find((e) => e.kind === "bypass_ice")!;
      expect(bypass).toMatchObject({
        sourceDefinitionId: FOOTBRIDGE,
        serverId: "hq",
        icePosition: 1,
      });
      expect(bypass.targetCardDefinitionId).toBe(rezzed ? 89 : undefined);
      expect(JSON.stringify(events)).not.toContain(f.target!);
      expect(
        events
          .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
          .some(
            (e) =>
              e.sourceDefinitionId === 89 && e.kind === "resolve_subroutine",
          ),
      ).toBe(false);
    }
    assertReplay(f.before, passed);
  },
);

it("resolves without reward or binding when no inner neighbour exists; a broken routine does neither", () => {
  const alone = encounter({ inner: false });
  const after = resolve(alone.state);
  expect(after.corp.credits).toBe(alone.state.corp.credits);
  expect(after.run!.nextApproachBypasses).toBeUndefined();
  expect(
    getPlayerView(after, "runner").publicEvents.at(-1)!.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({ bypassScheduled: false, amount: 0 }),
  );
  const f = encounter({ breaker: true });
  let state = f.state;
  const breaker = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 226,
  )!;
  for (
    let n = 0;
    n < 5 &&
    !getLegalActions(state, "runner").some(
      (a) => a.type === "break_subroutine" && a.source === breaker,
    );
    n++
  )
    state = apply(
      state,
      offer(state, "runner", "pump_breaker", (a) => a.source === breaker),
    );
  state = apply(
    state,
    offer(state, "runner", "break_subroutine", (a) => a.source === breaker),
  );
  const result = resolve(state);
  expect(result.corp.credits).toBe(state.corp.credits);
  expect(result.run!.nextApproachBypasses).toBeUndefined();
  assertReplay(f.before, result);
});

it.each([0, 5])(
  "carries a dynamic amount %s through ordinary resolution, including copied routines",
  (amount) => {
    const f = encounter();
    withCreditAmount(f.state, f.source, amount);
    const before = structuredClone(f.state);
    const state = approachNext(resolve(f.state));
    expect(state.corp.credits).toBe(before.corp.credits + amount);
    expect(state.run!.position.kind).toBe("server");
    assertReplay(before, state);
  },
);

it("expires an existing next-approach rez discount when the same target is bypassed", () => {
  const f = encounter({ rezzed: false });
  // Controlled discount receipt from the existing owner; all subsequent actions are native.
  prepareNextInnerIceRezDiscount(f.state, f.source, 2);
  const before = structuredClone(f.state);
  const scheduled = resolve(f.state);
  expect(scheduled.run!.nextApproachRezDiscounts).toHaveLength(1);
  expect(scheduled.run!.nextApproachBypasses).toHaveLength(1);
  const passed = approachNext(scheduled);
  expect(passed.run!.position.kind).toBe("server");
  expect(passed.run!.nextApproachBypasses).toBeUndefined();
  expect(passed.run!.nextApproachRezDiscounts).toBeUndefined();
  expect(passed.cardInstances[f.target!]!.rezzed).toBe(false);
  expect(passed.corp.credits).toBe(before.corp.credits + 3);
  assertReplay(before, passed);
});

it("keeps income on jack-out and removes every binding at run end", () => {
  const f = encounter(),
    scheduled = resolve(f.state);
  const ended = apply(scheduled, offer(scheduled, "runner", "jack_out"));
  expect(ended.run).toBeUndefined();
  expect(ended.corp.credits).toBe(f.state.corp.credits + 3);
  assertReplay(f.before, ended);
});

it("does not retarget a replacement neighbour or a target that left and was reinstalled", () => {
  const f = encounter();
  let state = resolve(f.state);
  const newIce = putCorpIceOnServer(state, "hq", 622);
  const server = state.corp.servers.find((s) => s.id === "hq")!;
  server.ice = [f.target!, newIce, f.source];
  Object.assign(state.cardInstances[newIce]!, { rezzed: true, faceup: true });
  state.run!.position = { kind: "ice", serverId: "hq", iceIndex: 1 };
  state.run!.approachedIceId = newIce;
  const changed = structuredClone(state);
  state = approachNext(state);
  expect(state.run!.encounteredIceId).toBe(newIce);
  expect(state.run!.nextApproachBypasses![0]!.targetIceId).toBe(f.target);
  assertReplay(changed, state);
  const departed = resolve(f.state);
  removeFromAllZones(departed, f.target!);
  departed.corp.hq.push(f.target!);
  departed.cardInstances[f.target!]!.zone = { side: "corp", zone: "hq" };
  expect(departed.run!.nextApproachBypasses).toBeUndefined();
  // Reinstallation retains the physical instance ID but is a new installation.
  removeFromAllZones(departed, f.target!);
  departed.corp.servers.find((s) => s.id === "hq")!.ice.unshift(f.target!);
  departed.cardInstances[f.target!]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  const checkpoint = structuredClone(departed);
  const encountered = approachNext(departed);
  expect(encountered.run!.encounteredIceId).toBe(f.target);
  expect(
    effectiveIceRunSubroutines(
      encountered,
      f.target!,
      definitionFor(encountered, f.target!),
    ).filter((s) => s.type === "end_the_run"),
  ).toHaveLength(1);
  assertReplay(checkpoint, encountered);
});

it("retains normal placement prices and protects stale action bindings", () => {
  const f = base();
  putCorpIceOnServer(f.state, "hq", 89);
  putCorpIceOnServer(f.state, "hq", 622);
  const offers = getLegalActions(f.state, "corp").filter(
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "hq",
  );
  expect(offers.map((a) => a.payload!.iceInstallIndex)).toEqual([0, 1, 2]);
  for (const action of offers) {
    const result = apply(f.state, action);
    expect(result.corp.credits).toBe(f.state.corp.credits - 2);
    expect(
      result.corp.servers.find((s) => s.id === "hq")!.ice[
        Number(action.payload!.iceInstallIndex)
      ],
    ).toBe(f.source);
    assertReplay(f.state, result);
  }
  const stale = offers[1]!,
    changed = structuredClone(f.state);
  changed.stateVersion++;
  const before = hashState(changed);
  expect(
    applyAction(changed, {
      matchId: changed.matchId,
      side: "corp",
      actionId: stale.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(changed)).toBe(before);
  f.state.corp.credits = 1;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "hq",
    ),
  ).toBe(false);
});

it("keeps the already earned binding after source removal, but consumes it on the first approach only", () => {
  const f = encounter(),
    scheduled = resolve(f.state);
  removeFromAllZones(scheduled, f.source);
  scheduled.corp.archives.push(f.source);
  scheduled.cardInstances[f.source]!.zone = { side: "corp", zone: "archives" };
  expect(scheduled.run!.nextApproachBypasses).toHaveLength(1);
  const checkpoint = structuredClone(scheduled);
  const passed = approachNext(scheduled);
  expect(passed.run!.position.kind).toBe("server");
  expect(passed.run!.nextApproachBypasses).toBeUndefined();
  assertReplay(checkpoint, passed);
  // A controlled loop returns to that continuously installed ICE in the same run.
  passed.run!.position = { kind: "ice", serverId: "hq", iceIndex: 0 };
  passed.run!.approachedIceId = f.target!;
  const repeated = structuredClone(passed);
  const encountered = approachNext(passed);
  expect(encountered.run!.encounteredIceId).toBe(f.target);
  expect(
    getPlayerView(encountered, "runner")
      .publicEvents.at(-1)!
      .publicPayload.resolvedEffects?.some((e) => e.kind === "bypass_ice") ??
      false,
  ).toBe(false);
  assertReplay(repeated, encountered);
});

it.each([false, true])(
  "tests the bound fort at the next approach after continuous movement (returned=%s)",
  (returned) => {
    const f = encounter(),
      scheduled = resolve(f.state);
    const hq = scheduled.corp.servers.find((s) => s.id === "hq")!;
    const rd = scheduled.corp.servers.find((s) => s.id === "rd")!;
    hq.ice = hq.ice.filter((id) => id !== f.target);
    rd.ice.push(f.target!);
    scheduled.cardInstances[f.target!]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
    if (returned) {
      rd.ice = rd.ice.filter((id) => id !== f.target);
      hq.ice.unshift(f.target!);
      scheduled.cardInstances[f.target!]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: "hq",
      };
    } else {
      scheduled.run!.attackedServerId = "rd";
      scheduled.run!.position = { kind: "ice", serverId: "rd", iceIndex: 0 };
    }
    const checkpoint = structuredClone(scheduled),
      after = approachNext(scheduled);
    expect(after.run!.nextApproachBypasses).toBeUndefined();
    if (returned) expect(after.run!.position.kind).toBe("server");
    else expect(after.run!.encounteredIceId).toBe(f.target);
    expect(after.corp.credits).toBe(f.state.corp.credits + 3);
    assertReplay(checkpoint, after);
  },
);

it.each([0, 3])(
  "resumes ordinary credit replacement with redirect %s without duplicate income or binding",
  (redirect) => {
    const f = encounter({ investment: true });
    const pending = resolve(f.state);
    expect(pending.pendingCorpCreditGainReplacement).toMatchObject({
      requestedAmount: 3,
      sourceDefinitionId: FOOTBRIDGE,
    });
    expect(pending.run!.nextApproachBypasses).toHaveLength(1);
    expect(pending.run!.resolvedSubroutineIndexes).toEqual([0]);
    expect(pending.corp.credits).toBe(f.state.corp.credits);
    let after = choose(pending, `redirect_${redirect}`);
    if (after.run!.phase === "encounter_ice") after = resolve(after);
    after = approachNext(after);
    expect(after.corp.credits).toBe(f.state.corp.credits + 3 - redirect);
    expect(after.run!.position.kind).toBe("server");
    expect(after.run!.nextApproachBypasses).toBeUndefined();
    expect(
      after.eventLog
        .flatMap(
          (e) =>
            (e.publicPayload.resolvedEffects ?? []) as Array<{ kind: string }>,
        )
        .filter((e) => e.kind === "bypass_ice"),
    ).toHaveLength(1);
    assertReplay(f.before, after);
  },
);
