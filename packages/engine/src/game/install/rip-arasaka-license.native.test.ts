import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  arasakaFixture,
  arasakaRun,
  corpTrashArasakaFixture,
} from "../../../../../tests/cards/arasaka-license/fixture";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { resolveRunnerDepartureReactions } from "./runner-departure-reactions";

it("uses the actual Hecate roll without advancing randomness for a preview", () => {
  const f = arasakaFixture("arasaka-hecate");
  const hecate = addRezzedCorpIceForTest(f.state, 1020, "hq", "rolled");
  const before = f.state.randomCounter;
  const strengths = (["code_gate", "wall"] as const).map((selected) => {
    const offer = arasakaRun(f.state, f.source, selected, "hq")!;
    expect(f.state.randomCounter).toBe(before);
    const run = apply(f.state, "runner", (a) => a.actionId === offer.actionId);
    expect(run.randomCounter).toBe(before + 1);
    const actual = run.cardInstances[hecate]!.encounterRolledIceSubtype;
    const strength = currentEffectiveIceStrength(run, hecate);
    expect(strength).toBe(actual === selected ? 0 : 3);
    return strength;
  });
  expect(strengths.sort()).toEqual([0, 3]);
});

it("matches the effective strength subtype after conversion, preserving other modifiers", () => {
  const f = arasakaFixture();
  f.state.cardInstances[f.wall]!.installedIceSubtypeConversions = ["wall"];
  const ordinary = currentEffectiveIceStrength(f.state, f.wall);
  for (const [type, strength] of [
    ["code_gate", 2],
    ["wall", ordinary],
  ] as const) {
    const offer = arasakaRun(f.state, f.source, type)!;
    const run = apply(f.state, "runner", (a) => a.actionId === offer.actionId);
    expect(currentEffectiveIceStrength(run, f.wall)).toBe(strength);
  }
});

it("uses one live license, independently prices both printed runs, and sets only base strength for the selected type", () => {
  const f = arasakaFixture();
  expect(f.state.runner).toMatchObject({ credits: 7, clicks: 3 });
  expect(f.state.runner.rig.resources).toContain(f.source);
  expect(currentEffectiveIceStrength(f.state, f.wall)).toBeGreaterThan(2);
  const delta = arasakaRun(f.state, f.source)!;
  const wrong = arasakaRun(f.state, f.source, "code_gate")!;
  const zero = arasakaRun(f.state, f.source, "wall")!;
  expect(new Set([delta.actionId, wrong.actionId, zero.actionId]).size).toBe(3);
  expect(delta.costs).toEqual([{ clicks: 1, credits: 2 }]);
  expect(zero.costs).toEqual([{ clicks: 2, credits: 2 }]);
  expect(wrong.costs).toEqual([{ clicks: 2, credits: 2 }]);
  const ordinary = currentEffectiveIceStrength(f.state, f.wall);
  for (const [a, strength, clicks] of [
    [delta, ordinary - 1, 2],
    [wrong, ordinary, 1],
    [zero, 2, 1],
  ] as const) {
    expect(
      a.runEncounterProjectionQuote?.ice[0]?.effectiveRunQuote
        ?.encounterStrength,
    ).toBe(strength);
    expect(
      buildMatchPlayerOffer(getPlayerView(f.state, "runner")).legalActions.some(
        (offer) =>
          offer.source === f.source &&
          offer.payload?.serverId === "rd" &&
          offer.payload?.selectedSubtype === a.payload?.selectedSubtype,
      ),
    ).toBe(true);
    const next = apply(f.state, "runner", (l) => l.actionId === a.actionId);
    expect(next.runner.credits).toBe(5);
    expect(next.runner.clicks).toBe(clicks);
    expect(next.run?.position.serverId).toBe("rd");
    expect(next.run?.encounteredIceId).toBe(f.wall);
    expect(currentEffectiveIceStrength(next, f.wall)).toBe(strength);
    expect(validateGameState(next)).toMatchObject({ ok: true });
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
  }
});

it("does not automatically replace a license, and a Runner-owned trash creates no Korp choice", () => {
  const f = arasakaFixture();
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.type === "install_card" && a.source === f.sourceCopy,
    ),
  ).toBe(false);
  const spent = getLegalActions(f.state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  const state = structuredClone(f.state);
  trashRunnerInstalledCardToHeap(state, f.source, spent);
  resolveRunnerDepartureReactions(state, spent);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingRunnerLicenseCorpTrash).toBeUndefined();
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "install_card" && a.source === f.sourceCopy,
    ),
  ).toBe(true);
});

it.each([true, false])(
  "actual Korp resource trash opens a free optional two-breaker choice (%s)",
  (accept) => {
    const f = corpTrashArasakaFixture();
    const n = f.corp.corp.credits;
    const click = f.corp.corp.clicks;
    const trashed = apply(
      f.corp,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
    );
    expect(trashed.runner.heap).toContain(f.source);
    expect(trashed.corp.credits).toBe(n - 2);
    expect(trashed.corp.clicks).toBe(click - 1);
    expect(trashed.pendingChoice).toMatchObject({
      side: "corp",
      sourceCardInstanceId: f.source,
      maxSelections: 1,
    });
    expect(trashed.pendingChoice?.options).toHaveLength(4);
    const option = trashed.pendingChoice!.options.find((o) =>
      accept
        ? String(o.value).split(",").includes(f.models[0]!) &&
          String(o.value).split(",").includes(f.models[1]!)
        : o.id === "decline",
    )!;
    const final = applyChoice(trashed, "corp", option.id);
    expect(final.runner.rig.programs).toContain(f.models[3]);
    expect(final.corp.credits).toBe(n - 2);
    expect(final.corp.clicks).toBe(click - 1);
    if (accept) {
      expect(final.runner.heap).toEqual(
        expect.arrayContaining(f.models.slice(0, 2)),
      );
      expect(final.eventLog.at(-1)?.publicPayload).toMatchObject({
        licenseBreakerTrashAppliedCount: 2,
      });
    } else
      expect(final.runner.rig.programs).toEqual(trashed.runner.rig.programs);
    expect(final.pendingChoice).toBeUndefined();
    expect(
      replayEvents(f.corp, final.eventLog.slice(f.corp.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(final) });
  },
);

it("rejects the stale activation and offers neither run for one credit", () => {
  const f = arasakaFixture();
  const oldRun = arasakaRun(f.state, f.source, "wall")!;
  const fresh = apply(f.state, "runner", (a) => a.type === "gain_credit");
  expect(
    applyAction(fresh, {
      matchId: fresh.matchId,
      side: "runner",
      actionId: oldRun.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      idempotencyKey: "arasaka-stale-offer",
    }).ok,
  ).toBe(false);
  const noFunds = structuredClone(f.state);
  noFunds.runner.credits = 1;
  expect(arasakaRun(noFunds, f.source)).toBeUndefined();
  expect(arasakaRun(noFunds, f.source, "wall")).toBeUndefined();
  const before = hashState(noFunds);
  expect(
    applyAction(noFunds, {
      matchId: noFunds.matchId,
      side: "runner",
      actionId: oldRun.actionId,
      clientKnownStateVersion: noFunds.stateVersion,
      idempotencyKey: "arasaka-unaffordable-current-version",
    }).ok,
  ).toBe(false);
  expect(hashState(noFunds)).toBe(before);
  const noClick = structuredClone(f.state);
  noClick.runner.clicks = 1;
  expect(arasakaRun(noClick, f.source)).toBeDefined();
  expect(arasakaRun(noClick, f.source, "wall")).toBeUndefined();
});

it("does not offer breaker trash if the installed license has no eligible target", () => {
  const f = corpTrashArasakaFixture("arasaka-zero-breakers", false);
  const s = apply(
    f.corp,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
  );
  expect(s.runner.heap).toContain(f.source);
  expect(s.pendingRunnerLicenseCorpTrash).toBeUndefined();
  expect(s.pendingChoice).toBeUndefined();
  expect(s.activeSide).toBe("corp");
});

it("can trash the only legal breaker or decline without inventing a second target", () => {
  const f = corpTrashArasakaFixture("arasaka-only-one-eligible-breaker", 1);
  const s = apply(
    f.corp,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
  );
  expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
    "breakers_0",
    "decline",
  ]);
  const res = applyChoice(s, "corp", "breakers_0");
  expect(res.corp.credits).toBe(s.corp.credits);
  expect(res.runner.heap).toContain(f.models[0]);
  expect(res.eventLog.at(-1)?.publicPayload).toMatchObject({
    licenseBreakerTrashAppliedCount: 1,
  });
});
