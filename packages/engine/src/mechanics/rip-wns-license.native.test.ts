import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { agendaPoints, checkWinConditions } from "../game/win-conditions";
import { trashCorpRdTopFacedown } from "../game/hidden-zone/corp-rd-trash";
import { removeFromAllZones } from "../game/state/zone-mutation";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  runnerNegotiationFixture,
  wnsLicense,
} from "../../../../tests/cards/negotiated-exchange/fixture";

import { addRezzedCorpRootForTest } from "../test-fixtures/index-test-helpers";

const worldsat = 1285;
function position() {
  const f = runnerNegotiationFixture(wnsLicense, [worldsat]);
  f.start.runner.credits = 12;
  const secondLicense = moveRunnerCardCopyToGrip(f.start, worldsat);
  removeFromAllZones(f.start, f.agenda);
  f.start.corp.rd.unshift(f.agenda);
  f.start.cardInstances[f.agenda]!.zone = { side: "corp", zone: "rd" };
  return { ...f, secondLicense };
}
function install(f: ReturnType<typeof position>) {
  return apply(
    f.start,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
}
function stealFromRd(f: ReturnType<typeof position>, publicity: number) {
  const installed = install(f);
  installed.runnerBonusAgendaPoints = installed.agendaPointsToWin - 1;
  installed.corp.badPublicity = publicity;
  const run = apply(
    installed,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  expect(run.corp.badPublicity).toBe(publicity);
  const access = apply(run, "runner", (a) => a.type === "access_card");
  expect(access.corp.badPublicity).toBe(publicity);
  return {
    installed,
    stolen: apply(access, "runner", (a) => a.type === "steal_agenda"),
  };
}

it.each([true, false])(
  "allows prevention of the license point after stealing (prevent %s)",
  (prevent) => {
    const f = position();
    const dept = addRezzedCorpRootForTest(f.start, 1014, "r4", "dept");
    const sysop = addRezzedCorpRootForTest(f.start, 564, "r4", "sysop");
    const { installed, stolen } = stealFromRd(f, 2);
    expect(stolen.corp.badPublicity).toBe(2);
    expect(stolen.runner.scoreArea).toContain(f.agenda);
    expect(stolen.winner).toBeNull();
    expect(
      stolen.eventLog.at(-1)?.publicPayload.resolvedEffects ?? [],
    ).not.toContainEqual(
      expect.objectContaining({ kind: "add_bad_publicity" }),
    );
    const settled = applyChoice(
      stolen,
      "corp",
      prevent ? "prevent:" + dept + ":" + sysop : "decline",
    );
    expect(settled.corp.badPublicity).toBe(prevent ? 2 : 3);
    expect(settled.runner.scoreArea).toEqual(stolen.runner.scoreArea);
    expect(settled.winner).toBeNull();
    expect(settled.runnerBadPublicityAttempts).toBeUndefined();
    const outcome = getPlayerView(settled, "runner").publicEvents.at(
      -1,
    )!.publicPayload;
    expect(outcome.runnerBadPublicityApplied).toBe(prevent ? 0 : 1);
    const awards =
      outcome.resolvedEffects?.filter((e) => e.kind === "add_bad_publicity") ??
      [];
    expect(awards).toHaveLength(prevent ? 0 : 1);
    if (!prevent)
      expect(awards[0]).toMatchObject({
        amount: 1,
        sourceDefinitionId: wnsLicense,
      });
    expect(settled.corp.archives.includes(sysop)).toBe(prevent);
    expect(validateGameState(settled).ok).toBe(true);
    expect(
      replayEvents(
        installed,
        settled.eventLog.slice(installed.eventLog.length),
      ),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(settled),
    });
  },
);

it("installs for five and is mutually exclusive with another installed License", () => {
  const f = position();
  expect(
    getLegalActions(f.start, "runner").some(
      (a) => a.type === "install_card" && a.source === f.secondLicense,
    ),
  ).toBe(true);
  const after = install(f);
  expect(after.runner.credits).toBe(7);
  expect(after.runner.rig.resources).toContain(f.source);
  expect(after.runner.grip).not.toContain(f.source);
  expect(after.runner.grip).toContain(f.secondLicense);
  expect(after.cardInstances[f.source]!.zone).toEqual({ side: "runner", zone: "rig" });
  expect(getPlayerView(after, "runner").runnerAgendaWinBlocked).toBe(true);
  expect(
    getLegalActions(after, "runner").some(
      (a) => a.type === "install_card" && a.source === f.secondLicense,
    ),
  ).toBe(false);
  const other = apply(
    f.start,
    "runner",
    (a) => a.type === "install_card" && a.source === f.secondLicense,
  );
  expect(
    getLegalActions(other, "runner").some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(false);
});

it("adds Bad Publicity on a real steal and does not award an agenda win", () => {
  const f = position();
  const { installed, stolen } = stealFromRd(f, 3);
  expect(stolen.runner.scoreArea).toContain(f.agenda);
  expect(agendaPoints(stolen, "runner")).toBeGreaterThanOrEqual(
    stolen.agendaPointsToWin,
  );
  expect(stolen.corp.badPublicity).toBe(4);
  expect(stolen.winner ?? null).toBeNull();
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(stolen, side);
    expect(view.runnerAgendaWinBlocked).toBe(true);
    expect(
      view.publicEvents.at(-1)?.publicPayload.resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "add_bad_publicity",
        sourceDefinitionId: wnsLicense,
        amount: 1,
        corpBadPublicityAfter: 4,
      }),
    );
  }
  expect(validateGameState(stolen).ok).toBe(true);
  expect(
    replayEvents(installed, stolen.eventLog.slice(installed.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(stolen));
});

it("still wins by Bad Publicity or deckout, and does not suppress the Corp's agenda win", () => {
  const publicity = stealFromRd(position(), 6).stolen;
  expect(publicity).toMatchObject({
    winner: "runner",
    gameEndReason: "bad_publicity_7",
  });
  const f = position();
  const licensed = install(f);
  trashCorpRdTopFacedown(licensed, licensed.corp.rd.length, "system");
  let corp = toCorpTurnFromRunnerMain(licensed);
  if (
    !corp.winner &&
    getLegalActions(corp, "corp").some((a) => a.type === "mandatory_draw")
  )
    corp = apply(corp, "corp", (a) => a.type === "mandatory_draw");
  expect(corp).toMatchObject({
    winner: "runner",
    gameEndReason: "corp_deck_empty",
  });
  const score = install(position());
  score.runnerBonusAgendaPoints = score.agendaPointsToWin;
  score.corpBonusAgendaPoints = score.agendaPointsToWin;
  expect(checkWinConditions(score)).toBe("corp");
});

it.each([1, 5])(
  "only a real Corp trash of WNS removes three points or the remaining %i",
  (p) => {
    const f = position();
    const installed = install(f);
    installed.corp.badPublicity = p;
    installed.runner.tags = 1;
    const corp = toCorpTurnFromRunnerMain(installed);
    const main = getLegalActions(corp, "corp").some(
      (a) => a.type === "mandatory_draw",
    )
      ? apply(corp, "corp", (a) => a.type === "mandatory_draw")
      : corp;
    const after = apply(
      main,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
    );
    expect(after.runner.heap).toContain(f.source);
    expect(after.corp.badPublicity).toBe(Math.max(0, p - 3));
    expect(
      getPlayerView(after, "runner").runnerAgendaWinBlocked,
    ).toBeUndefined();
    expect(
      getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload
        .resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "remove_bad_publicity",
        sourceDefinitionId: wnsLicense,
        amount: Math.min(3, p),
        corpBadPublicityAfter: Math.max(0, p - 3),
      }),
    );
  },
);
