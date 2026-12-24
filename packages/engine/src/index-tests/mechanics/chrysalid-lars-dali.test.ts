import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { spendCorpAgendaPoints } from "../../game/state/corp-agenda-point-cost";
import { moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  choose,
  hardwired,
  lars,
  larsFixture,
  matchingAgenda,
  nash,
  offer,
  otherAgenda,
  putAgenda,
  requirement,
  roberto,
  score,
  standardEnd,
} from "../../../../../tests/chrysalid-matrix/lars-dali/fixture";
import {
  aubrey,
  aubreyActivate,
  aubreyLaunch,
  driveAubreyRun,
} from "../../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import type { GameState } from "@netgrid/shared";

const corpViewRoot = (state: GameState, server = "r2") =>
  getPlayerView(state, "corp").servers.find((s) => s.id === server)?.root[0];
const offeredScore = (state: GameState, target: string) =>
  getLegalActions(state, "corp").some(
    (a) =>
      a.type === "score_agenda" &&
      (a.source === target || a.payload?.cardId === target),
  );

it("uses exactly +2 only after an actual same-title Corp score, with no hidden root reveal or stacking", () => {
  const f = larsFixture();
  const first = putAgenda(f.state, matchingAgenda, "r1");
  const second = putAgenda(f.state, matchingAgenda, "r2", requirement + 1);
  const different = putAgenda(f.state, otherAgenda, "r3");
  expect(corpViewRoot(f.state)?.advancementRequirement).toBe(requirement);
  expect(offeredScore(f.state, second)).toBe(true);
  expect(f.state.corp.scoreArea).not.toContain(first);
  const after = score(f.state, first);
  expect(after.corp.scoreArea).toEqual([...f.state.corp.scoreArea, first]);
  expect(after.cardInstances[first]?.zone).toEqual({ side: "corp", zone: "scoreArea" });
  expect(after.corp.servers.find((s) => s.id === "r2")?.root).toContain(second);
  expect(after.cardInstances[first]?.scoredAtStateVersion).toBe(
    after.stateVersion,
  );
  expect(corpViewRoot(after)?.advancementRequirement).toBe(requirement + 2);
  expect(corpViewRoot(after)?.agendaDifficultyModifier).toBe(2);
  const hidden = getPlayerView(after, "runner").servers.find(
    (s) => s.id === "r2",
  )?.root[0];
  expect(hidden?.known).toBe(false);
  expect(hidden?.definitionId).toBeUndefined();
  expect(hidden?.advancementRequirement).toBeUndefined();
  expect(hidden?.agendaDifficultyModifier).toBeUndefined();
  expect(offeredScore(after, second)).toBe(false);
  expect(offeredScore(after, different)).toBe(true);
  const advanced = apply(
    after,
    offer(
      after,
      "corp",
      (a) =>
        a.type === "advance_card" &&
        (a.source === second || a.payload?.cardId === second),
    ),
  );
  expect(advanced.cardInstances[second]?.advancementCounters).toBe(requirement + 2);
  expect(advanced.corp.credits).toBe(after.corp.credits - 1);
  expect(advanced.corp.clicks).toBe(after.corp.clicks - 1);
  expect(offeredScore(advanced, second)).toBe(true);
  const both = score(advanced, second);
  expect(both.corp.scoreArea).toEqual([...after.corp.scoreArea, second]);
  expect(both.cardInstances[second]?.zone).toEqual({ side: "corp", zone: "scoreArea" });
  expect(
    getPlayerView(both, "corp").own.scoreArea?.find(
      (c) => c.instanceId === first,
    )?.advancementRequirement,
  ).toBe(requirement + 2);
  const thirdFixture = structuredClone(both);
  const last = putAgenda(thirdFixture, matchingAgenda, "r4", requirement + 2);
  expect(offeredScore(thirdFixture, last)).toBe(true);
  expect(corpViewRoot(thirdFixture, "r4")?.advancementRequirement).toBe(
    requirement + 2,
  );
  assertReplay(f.state, both);
});

it("remembers public scoring provenance after the card's points are paid away and after it leaves the score area", () => {
  const f = larsFixture({ active: false, credits: 10 });
  const first = putAgenda(f.state, matchingAgenda, "r1");
  const again = putAgenda(f.state, matchingAgenda, "r2");
  const initial = score(f.state, first);
  spendCorpAgendaPoints(initial, 2);
  expect(initial.cardInstances[first]?.agendaPointsSpent).toBe(2);
  // A bounded zone-change fixture, retaining the score produced by the real
  // score action above. The same receipt survives moves and nonpublic storage.
  removeFromAllZones(initial, first);
  initial.corp.rd.push(first);
  Object.assign(initial.cardInstances[first]!, {
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  });
  expect(initial.corp.scoreArea).not.toContain(first);
  expect(offeredScore(initial, again)).toBe(true);
  const before = standardEnd(initial);
  const install = offer(
    before,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  const installed = apply(before, install);
  expect(installed.runner.credits).toBe(before.runner.credits - 6);
  expect(installed.runner.rig.resources).toContain(f.source);
  expect(corpViewRoot(installed)?.advancementRequirement).toBe(requirement + 2);
  assertReplay(initial, installed);
});

it("requires the exact six-credit install price and rejects the same quote one credit short", () => {
  const exact = larsFixture({
    active: false,
    credits: 6,
    seed: "lars-install-price",
  });
  const denied = larsFixture({
    active: false,
    credits: 5,
    seed: "lars-install-price",
  });
  const ready = standardEnd(exact.state);
  const missingCredit = standardEnd(denied.state);
  const install = offer(
    ready,
    "runner",
    (a) => a.type === "install_card" && a.source === exact.source,
  );
  expect(
    getLegalActions(missingCredit, "runner").some(
      (a) => a.type === "install_card" && a.source === denied.source,
    ),
  ).toBe(false);
  const unchangedHash = hashState(missingCredit);
  expect(
    applyAction(missingCredit, {
      matchId: missingCredit.matchId,
      side: "runner",
      actionId: install.actionId,
      clientKnownStateVersion: missingCredit.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(missingCredit)).toBe(unchangedHash);
  const installed = apply(ready, install);
  expect(installed.runner.credits).toBe(0);
  expect(installed.runner.rig.resources).toContain(exact.source);
  assertReplay(exact.state, installed);
});

it("does not mistake exposure or a real Runner steal for Corp scoring", () => {
  const f = larsFixture();
  const target = putAgenda(f.state, matchingAgenda, "r1");
  const sameTitle = putAgenda(f.state, matchingAgenda, "r2");
  f.state.cardInstances[target]!.faceup = true;
  expect(offeredScore(f.state, sameTitle)).toBe(true);
  let s = standardEnd(f.state);
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  for (let i = 0; i < 30 && s.run; i++) {
    const choices = getLegalActions(s, s.activeSide);
    const step =
      choices.find((a) => a.type === "steal_agenda") ??
      choices.find((a) =>
        ["access_card", "continue_run", "decline_rez"].includes(a.type),
      );
    if (!step) throw new Error(`unhandled steal fixture: ${s.timingPoint}`);
    s = apply(s, step);
  }
  expect(s.runner.scoreArea).toContain(target);
  expect(s.cardInstances[target]?.scoredAtStateVersion).toBeUndefined();
  expect(corpViewRoot(s)?.advancementRequirement).toBe(requirement);
  assertReplay(f.state, s);
});

it.each([
  [0, 0],
  [1, 0],
  [3, 1],
] as const)(
  "at Runner start loses available credits from %i to %i and always forgoes one action",
  (before, after) => {
    const f = larsFixture({ credits: before });
    const next = standardEnd(f.state);
    expect(next.runner.credits).toBe(after);
    expect(next.runner.clicks).toBe(3);
    const effects = getPlayerView(next, "runner")
      .publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .filter((e) => e.sourceDefinitionId === lars);
    expect(
      effects
        .filter((effect) => effect.kind === "lose_actions")
        .map((effect) => effect.amount),
    ).toEqual([1]);
    if (before > 0)
      expect(
        effects.find((effect) => effect.kind === "lose_credits")?.amount,
      ).toBe(before - after);
    assertReplay(f.state, next);
  },
);

it("takes the actual chosen start-effect order and foregoes R013's restricted action first", () => {
  const f = larsFixture({ credits: 1, extras: [hardwired, roberto] });
  const pending = standardEnd(f.state);
  expect(pending.pendingChoice?.source).toMatch(/^runner_start\.order:/);
  const chooseOrder = (definitionId: number) =>
    choose(
      pending,
      pending.pendingChoice!.options.find(
        (option) =>
          option.value ===
          (definitionId === lars ? f.source : f.extraSources.get(definitionId)),
      )!.id,
    );
  for (const [first, credits] of [
    [lars, 1],
    [roberto, 0],
  ] as const) {
    const next = chooseOrder(first);
    expect(next.runner.credits).toBe(credits);
    expect(next.runner.clicks).toBe(4);
    expect(next.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toContain(
      f.extraSources.get(hardwired),
    );
    expect(
      getLegalActions(next, "runner")
        .filter((a) => a.type === "start_run")
        .every((a) => !a.abilityRef),
    ).toBe(true);
    assertReplay(f.state, next);
  }
});

it("does not give a second same-title unique resource, leave a tagged Lars untrashed, or offer prevention", () => {
  const f = larsFixture({ credits: 15, extras: [nash, 211] });
  const duplicate = moveRunnerCardCopyToGrip(f.state, lars);
  let s = standardEnd(f.state);
  const copy = offer(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === duplicate,
  );
  const attempted = apply(s, copy);
  expect(
    attempted.pendingChoice?.options.map((option) => option.value),
  ).toEqual(expect.arrayContaining([f.source, duplicate]));
  const keep = attempted.pendingChoice?.options.find(
    (option) => option.value === f.source,
  );
  expect(keep).toBeDefined();
  s = choose(attempted, keep!.id);
  expect(
    s.runner.rig.resources.filter(
      (id) => s.cardInstances[id]?.definitionId === lars,
    ),
  ).toEqual([f.source]);
  expect(s.runner.heap).toContain(duplicate);
  s.runner.tags = 1;
  const ended = standardEnd(s);
  expect(ended.runner.heap).toContain(f.source);
  expect(ended.runner.rig.resources).toEqual(
    expect.arrayContaining([...f.extraSources.values()]),
  );
  expect(ended.pendingChoice?.presentationKey ?? "").not.toMatch(/prevent/);
  const rows = getPlayerView(ended, "corp").publicEvents.flatMap(
    (e) => e.publicPayload.resolvedEffects ?? [],
  );
  expect(rows).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "trash_source",
        sourceDefinitionId: lars,
        reason: "tagged_end_turn_unpreventable_self_trash",
      }),
    ]),
  );
  assertReplay(s, ended);
});

it("survives Corp turn-end and an untagged turn, but trashes on Aubrey's actual (not offered) Runner turn close", () => {
  const f = larsFixture({ credits: 8, extras: [aubrey] });
  f.state.runner.tags = 1;
  let s = standardEnd(f.state);
  expect(s.runner.rig.resources).toContain(f.source);
  while (s.pendingChoice?.source.startsWith("runner_start.order:")) {
    s = choose(s, s.pendingChoice.options[0]!.id);
  }
  const clean = structuredClone(s);
  clean.runner.tags = 0;
  expect(standardEnd(clean).runner.rig.resources).toContain(f.source);
  s.runner.clicks = 0;
  for (const id of s.corp.archives.splice(0)) {
    s.corp.rd.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  const start = s;
  const begun = aubreyActivate({
    state: s,
    source: f.extraSources.get(aubrey)!,
  });
  expect(begun.runner.rig.resources).toContain(f.source);
  const first = driveAubreyRun(aubreyLaunch(begun));
  expect(first.runner.rig.resources).toContain(f.source);
  const final = driveAubreyRun(aubreyLaunch(first));
  expect(final.runner.heap).toContain(f.source);
  expect(final.runnerTurnFlags?.runnerEndRunPair).toBeUndefined();
  expect(
    getPlayerView(final, "runner").publicEvents.at(-1)?.publicPayload
      .runnerEndRunPairTurnClosed,
  ).toBe(true);
  assertReplay(start, final);
});
