import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/chrysalid-matrix/cm_r022_markus-apprentice-sysop.card-spec";
import {
  moveCorpCardCopyToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  choose,
  assertReplay,
  markusFixture,
  markusRun,
  throughMarkusAccess,
} from "./fixture";

it.each(["hq", "rd"] as const)(
  "pays one negative marker for exactly a central-only free Runner action, installs only actual ICE accessed in %s",
  (server) => {
    const f = markusFixture({ HQ: server === "hq" });
    const existing = putCorpIceOnServer(f.state, "archives", 446);
    f.state.runner.clicks = 0;
    f.state.corp.credits = 0;
    expect(cardSpec.text.rulesText).toContain(
      "The Corp must install it outermost on that fort and rez it, both free.",
    );
    expect(
      getLegalActions(f.state, "runner")
        .filter(
          (offer) => offer.type === "start_run" && offer.source === f.markus,
        )
        .map((a) => a.payload?.serverId)
        .sort(),
    ).toEqual(["hq", "rd"]);
    const started = markusRun(f.state, f.markus, f.breaker, server);
    expect(started.runner.clicks).toBe(0);
    const ordinal = (f.state.runnerTurnFlags?.runnerActionOrdinal ?? 0) + 1;
    expect(started.run?.runnerActionOrdinal).toBe(ordinal);
    expect(started.runnerTurnFlags?.runnerActionOrdinal).toBe(ordinal);
    expect(
      started.cardInstances[f.breaker]?.counters?.breaker_strength_penalty,
    ).toBe(1);
    const choice = throughMarkusAccess(started);
    expect(choice.pendingChoice).toMatchObject({
      side: "runner",
      presentationKey: "accessed_ice_installation",
    });
    expect(getPlayerView(choice, "corp").pendingChoice).toBeUndefined();
    expect(getLegalActions(choice, "corp")).toHaveLength(0);
    expect(
      choice.pendingChoice?.options.every(
        (o) => o.metadata?.targetCardInstanceId === f.targetIce,
      ),
    ).toBe(true);
    const option = choice.pendingChoice!.options.find(
      (o) => o.metadata?.targetServerId === "archives",
    )!;
    const final = choose(choice, option.id);
    expect(final.corp.servers.find(({ id }) => id === "archives")?.ice).toEqual(
      [existing, f.targetIce],
    );
    expect(final.cardInstances[f.targetIce]).toMatchObject({
      owner: "corp",
      controller: "corp",
      faceup: true,
      rezzed: true,
    });
    expect(final.corp.clicks).toBe(f.state.corp.clicks);
    expect(final.corp.credits).toBe(0);
    expect(final.run).toBeUndefined();
    expect(
      getLegalActions(final, "runner").filter((a) => a.source === f.markus),
    ).toHaveLength(0);
    expect(
      getPlayerView(final, "runner").publicEvents.at(-1)?.publicPayload
        .accessedIceInstallation,
    ).toMatchObject({
      sourceDefinitionId: 1059,
      iceDefinitionId: 635,
      serverId: "archives",
      rezzed: true,
    });
    assertReplay(f.state, final);
  },
);

it("does not steal an actual agenda, pays a zero-strength breaker's marker and trashes it before starting", () => {
  const f = markusFixture({ agenda: true });
  f.state.cardInstances[f.breaker]!.strengthModifier -= getPlayerView(
    f.state,
    "runner",
  ).own.rig!.find((c) => c.instanceId === f.breaker)!.strength!;
  const start = markusRun(f.state, f.markus, f.breaker);
  expect(start.runner.heap).toContain(f.breaker);
  expect(start.runner.memoryUsed).toBe(f.state.runner.memoryUsed - 1);
  let state = start;
  for (
    let step = 0;
    step < 15 && state.run && !state.run.accessedCardId;
    step++
  ) {
    const action = ["continue_run", "access_card"]
      .map((type) =>
        getLegalActions(state, state.activeSide).find((a) => a.type === type),
      )
      .find(Boolean);
    if (!action) throw Error("missing legal approach/access");
    state = apply(state, action);
  }
  expect(getLegalActions(state, "runner").map(({ type }) => type)).toEqual([
    "decline_trash",
  ]);
  const final = throughMarkusAccess(state);
  expect(final.runner.scoreArea).not.toContain(f.targetIce);
  expect(final.corp.rd).toContain(f.targetIce);
  expect(final.pendingChoice).toBeUndefined();
  assertReplay(f.state, final);
});

it("retains a real accessed asset even when the Runner could afford its normal trash cost", () => {
  const f = markusFixture({ asset: true });
  let state = markusRun(f.state, f.markus, f.breaker);
  while (state.run && !state.run.accessedCardId) {
    const next = getLegalActions(state, state.activeSide).find(
      (a) => a.type === "continue_run" || a.type === "access_card",
    );
    if (!next) throw Error("missing lawful asset access");
    state = apply(state, next);
  }
  expect(state.run?.accessedCardId).toBe(f.targetIce);
  expect(getLegalActions(state, "runner").map(({ type }) => type)).toEqual([
    "decline_trash",
  ]);
  const after = throughMarkusAccess(state);
  expect(after.corp.rd).toContain(f.targetIce);
  expect(after.corp.archives).not.toContain(f.targetIce);
  expect(after.pendingChoice).toBeUndefined();
  assertReplay(f.state, after);
});

it("continuously clears an already-negative Icebreaker when Markus becomes active", () => {
  const f = markusFixture({ install: false });
  f.state.cardInstances[f.breaker]!.strengthModifier = -20;
  expect(f.state.runner.rig.programs).toContain(f.breaker);
  const installed = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.markus,
    ),
  );
  expect(installed.runner.heap).toContain(f.breaker);
  expect(installed.runner.memoryUsed).toBe(f.state.runner.memoryUsed - 1);
  expect(
    getLegalActions(installed, "runner").filter((a) => a.source === f.markus),
  ).toHaveLength(0);
  assertReplay(f.state, installed);
});

it("uses all and only actually accessed stored ICE and honors the ICE's legal placement", () => {
  const f = markusFixture();
  // Highlighter's real continuous modifier provides a second R&D access.
  f.state.purgeableRunnerVirusCounters = { corp: { highlighter: 2 } };
  const first = f.targetIce;
  const second = moveCorpCardCopyToHq(f.state, 446);
  f.state.corp.hq = f.state.corp.hq.filter((id) => id !== second);
  f.state.cardInstances[second]!.zone = { side: "corp", zone: "rd" };
  f.state.corp.rd = [
    first,
    second,
    ...f.state.corp.rd.filter((id) => id !== first && id !== second),
  ];
  const opened = throughMarkusAccess(markusRun(f.state, f.markus, f.breaker));
  const candidates = new Set(
    opened.pendingChoice?.options.map((o) => o.metadata?.targetCardInstanceId),
  );
  expect(candidates).toEqual(new Set([first, second]));
  const target = opened.pendingChoice!.options.find(
    (o) =>
      o.metadata?.targetCardInstanceId === second &&
      o.metadata.targetServerId === "hq",
  )!;
  const final = choose(opened, target.id);
  expect(final.corp.rd).toContain(first);
  expect(final.corp.rd).not.toContain(second);
  expect(final.corp.servers.find(({ id }) => id === "hq")?.ice).toEqual([
    second,
  ]);
  expect(final.cardInstances[second]?.rezzed).toBe(true);
  assertReplay(f.state, final);
});

it("banks the printed restricted action immediately, keeps it across an unrelated action, and only spends the grant on HQ or R&D", () => {
  const f = markusFixture();
  const bank = offer(
    f.state,
    "runner",
    (a) =>
      a.type === "trigger_ability" &&
      a.payload?.runnerAbility === "bank_strength_marker_central_run" &&
      a.payload.targetCardId === f.breaker,
  );
  const ready = apply(f.state, bank);
  expect(ready.run).toBeUndefined();
  expect(ready.runner.clicks).toBe(f.state.runner.clicks);
  expect(ready.runnerTurnFlags?.runnerActionOrdinal).toBe(
    f.state.runnerTurnFlags?.runnerActionOrdinal,
  );
  expect(
    ready.cardInstances[f.breaker]?.counters?.breaker_strength_penalty,
  ).toBe(1);
  expect(ready.runnerTurnFlags?.restrictedRunGrants).toHaveLength(1);
  const intervening = apply(
    ready,
    offer(ready, "runner", (a) => a.type === "gain_credit"),
  );
  expect(intervening.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(intervening.runnerTurnFlags?.restrictedRunGrants).toHaveLength(1);
  const totalOffers = getLegalActions(intervening, "runner");
  expect(
    totalOffers
      .filter((a) => a.payload?.strengthMarkerStoredGrant === true)
      .map((a) => a.payload?.serverId)
      .sort(),
  ).toEqual(["hq", "rd"]);
  expect(totalOffers.some((a) => a.type === "end_turn")).toBe(false);
  const use = offer(
    intervening,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.payload?.strengthMarkerStoredGrant === true &&
      a.payload.serverId === "rd",
  );
  const started = apply(intervening, use);
  expect(started.runner.clicks).toBe(intervening.runner.clicks);
  const ordinal = (intervening.runnerTurnFlags?.runnerActionOrdinal ?? 0) + 1;
  expect(started.run?.runnerActionOrdinal).toBe(ordinal);
  expect(started.runnerTurnFlags?.runnerActionOrdinal).toBe(ordinal);
  expect(
    started.cardInstances[f.breaker]?.counters?.breaker_strength_penalty,
  ).toBe(1);
  expect(started.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  expect(started.run?.accessedIceInstallation?.sourceDefinitionId).toBe(1059);
  assertReplay(f.state, started);
});

it.each([false, true])(
  "waives base costs but requires real Corp resources for Glacier's mandatory Agenda Point and the fort's Pox tax (funded: %s)",
  (funded) => {
    const f = markusFixture({ glacier: true });
    f.state.corpBonusAgendaPoints = funded ? 1 : 0;
    f.state.corp.credits = funded ? 1 : 0;
    f.state.poxCountersByServer = { archives: 2 };
    const existing = putCorpIceOnServer(f.state, "archives", 446);
    const opened = throughMarkusAccess(markusRun(f.state, f.markus, f.breaker));
    if (!funded) {
      expect(opened.pendingChoice).toBeUndefined();
      expect(opened.corp.rd).toContain(f.targetIce);
      expect(opened.cardInstances[f.targetIce]?.rezzed).toBe(false);
      assertReplay(f.state, opened);
      return;
    }
    expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
    const option = opened.pendingChoice!.options.find(
      (o) => o.metadata?.targetServerId === "archives",
    )!;
    const after = choose(opened, option.id);
    expect(after.corp.credits).toBe(0);
    expect(after.corpBonusAgendaPoints).toBe(0);
    expect(after.corp.servers.find(({ id }) => id === "archives")?.ice).toEqual(
      [existing, f.targetIce],
    );
    expect(after.cardInstances[f.targetIce]?.rezzed).toBe(true);
    expect(
      getPlayerView(after, "corp").publicEvents.at(-1)?.publicPayload
        .accessedIceInstallation?.additionalCosts,
    ).toEqual({ installCredits: 1, rezCredits: 0, agendaPoints: 1 });
    assertReplay(f.state, after);
  },
);
