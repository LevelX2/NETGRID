import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  protectedRunOffer,
  trodesDamageAccessFixture,
  trodesFixture,
} from "../../../../../tests/cards/skin-inductance-trodes/fixture";
import {
  createDamageImminentEvent,
  doDamage,
  resolveDamageImminentEvent,
} from "../damage/damage-event-resolution";

it("installs, pays exactly one action and trashes the source; its quote reveals no unrezzed ICE", () => {
  const f = trodesFixture();
  expect(f.installed.runner).toMatchObject({ credits: 7, clicks: 3 });
  const click = protectedRunOffer(f.installed, f.source)!;
  expect(click.runEncounterProjectionQuote).toMatchObject({
    encounterIceStrengthDelta: 2,
    ignoreApSubroutinesAndNetCoreDamage: true,
    ice: [{ instanceId: f.ap, effectiveRunQuote: { subroutines: [] } }],
  });
  expect(JSON.stringify(click.runEncounterProjectionQuote)).not.toContain(
    f.codeGate,
  );
  const active = apply(
    f.installed,
    "runner",
    (a) => a.actionId === click.actionId,
  );
  expect(active.run).toMatchObject({
    encounterIceStrengthDelta: 2,
    ignoreApSubroutinesAndNetCoreDamage: true,
  });
  expect(active.runner.clicks).toBe(2);
  expect(active.runner.credits).toBe(7);
  expect(active.runner.heap).toEqual([...f.installed.runner.heap, f.source]);
  expect(active.runner.rig.hardware).toEqual(
    f.installed.runner.rig.hardware.filter((id) => id !== f.source),
  );
  expect(active.run?.attackedServerId).toBe("rd");
  expect(active.run?.encounteredIceId).toBe(f.ap);
  const apRef = active.cardInstances[f.ap]!.publicInstallation;
  expect(apRef).toBeDefined();
  expect(apRef).not.toBe(f.ap);
  for (const side of ["runner", "corp"] as const) {
    const known = getPlayerView(active, side)
      .servers.find((s) => s.id === "rd")!
      .ice.find((i) => i.instanceId === (side === "runner" ? apRef : f.ap))!;
    expect(known.effectiveRunQuote?.subroutines).toEqual([]);
    expect(known.strength).toBe(5);
  }
  expect(
    getLegalActions(active, "runner").some(
      (a) => a.type === "break_subroutine",
    ),
  ).toBe(false);
  const counter = active.randomCounter;
  const through = apply(active, "runner", (a) => a.type === "continue_run");
  expect(through.randomCounter).toBe(counter);
  const replay = replayEvents(
    f.initial,
    through.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(through));
});

it.each(["net", "core", "meat"] as const)(
  "applies damage scope without rewinding %s or consuming a random draw for immunity",
  (damageType) => {
    const f = trodesFixture();
    const next = apply(
      f.installed,
      "runner",
      (a) => a.actionId === protectedRunOffer(f.installed, f.source)?.actionId,
    );
    const beforeGrip = next.runner.grip.length;
    const count = next.randomCounter;
    const request = {
      amount: 1,
      damageType,
      damageId: "trodes-test",
      source: "effect",
      randomSource: ["c", 11] as const,
    };
    const imminent = createDamageImminentEvent(next, request);
    expect(imminent.payload.amount).toBe(damageType === "meat" ? 1 : 0);
    expect(resolveDamageImminentEvent(next, imminent).amount).toBe(
      damageType === "meat" ? 1 : 0,
    );
    if (damageType === "meat") {
      expect(next.runner.grip).toHaveLength(beforeGrip - 1);
      expect(next.randomCounter).toBe(count + 1);
    } else {
      expect(doDamage(next, request)).toMatchObject({
        amount: 0,
        ignoredRunDamage: 1,
      });
      expect(next.runner.grip).toHaveLength(beforeGrip);
      expect(next.randomCounter).toBe(count);
      expect(next.runner.coreDamage).toBe(0);
      delete next.run;
      expect(doDamage(next, request).amount).toBe(1);
    }
  },
);

it("ignores the real Fetal AI access packet, without waiving its theft cost or revealing other R&D cards", () => {
  const { state, source, fetal } = trodesDamageAccessFixture();
  const before = state.runner.grip.slice();
  const expectedRandom = state.randomCounter;
  const actionId = protectedRunOffer(state, source)!.actionId;
  let s = apply(state, "runner", (a) => a.actionId === actionId);
  for (let i = 0; i < 8 && s.run && !s.run.accessedCardId; i++) {
    const side = s.activeSide;
    s = apply(
      s,
      side,
      (a) => a.type === "continue_run" || a.type === "access_card",
    );
  }
  expect(s.run?.accessedCardId).toBe(fetal);
  expect(s.runner.grip).toEqual(before);
  expect(s.randomCounter).toBe(expectedRandom);
  expect(s.pendingChoice).toBeUndefined();
  const steal = getLegalActions(s, "runner").find(
    (a) => a.type === "steal_agenda",
  )!;
  expect(steal.costs).toEqual([{ credits: 2 }]);
  for (const viewer of ["runner", "corp"] as const) {
    expect(
      getPlayerView(s, viewer).publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      damageType: "net",
      damageAmount: 0,
      ignoredRunDamage: 2,
    });
  }
  const stolen = apply(s, "runner", (a) => a.actionId === steal.actionId);
  expect(stolen.runner.credits).toBe(s.runner.credits - 2);
  expect(stolen.run).toBeUndefined();
  expect(stolen.runner.scoreArea).toContain(fetal);
  const replay = replayEvents(
    state,
    stolen.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(stolen));
});

it.each([false, true])(
  "charges rezzed run-start tax once and retains the source until optional bank support settles (%s)",
  (useBank) => {
    const f = trodesFixture();
    let s = f.installed;
    addCorpCardToHqForTest(s, 544, "trodes-tax");
    const tax = putCorpRootInRemote(s, 544);
    s.cardInstances[tax]!.rezzed = s.cardInstances[tax]!.faceup = true;
    let bank: string | undefined;
    if (useBank) {
      bank = "trodes-chiba-bank";
      addRunnerHandCard(s, bank, 191);
      s = apply(
        s,
        "runner",
        (a) => a.type === "install_card" && a.source === bank,
      );
    }
    s.runner.credits = 1;
    const start = s;
    if (!useBank) {
      const poor = structuredClone(start);
      poor.runner.credits = 0;
      expect(protectedRunOffer(poor, f.source)).toBeUndefined();
      expect(poor.runner.rig.hardware).toContain(f.source);
      const locked = structuredClone(start);
      locked.runnerTurnFlags!.runLockActionsPending = 1;
      expect(protectedRunOffer(locked, f.source)).toBeUndefined();
    }
    const startingClicks = s.runner.clicks;
    const startOffer = protectedRunOffer(s, f.source)!;
    expect(startOffer.payload?.runStartTaxCredits).toBe(1);
    expect(startOffer.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(1);
    s = apply(s, "runner", (a) => a.actionId === startOffer.actionId);
    if (useBank) {
      expect(s.run).toBeUndefined();
      expect(s.runnerCostPenaltySupportWindow?.paymentContext).toBe(
        "runner_run_start",
      );
      expect(s.runner.rig.hardware).toContain(f.source);
      expect(s.runner.clicks).toBe(startingClicks);
      s = apply(s, "runner", (a) => a.source === bank);
      expect(s.runner.credits).toBe(4);
      s = apply(
        s,
        "runner",
        (a) =>
          a.actionId === startOffer.actionId &&
          a.payload?.runnerCostPenaltySupportContinuation === true,
      );
    }
    expect(s.runner.credits).toBe(useBank ? 3 : 0);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(
        start.eventLog.length - s.eventLog.length,
      );
      for (const opening of events.slice(0, -1))
        expect(opening.publicPayload.runCreditPayments).toBeUndefined();
      expect(events.at(-1)?.publicPayload.runCreditPayments).toEqual([
        {
          purpose: "startTax", amount: 1, poolCredits: 1,
          hiddenHostedCredits: 0, reserves: [], causeDefinitionIds: [544],
        },
      ]);
    }
    expect(s.runner.clicks).toBe(startingClicks - 1);
    expect(s.runner.heap).toContain(f.source);
    expect(s.run?.ignoreApSubroutinesAndNetCoreDamage).toBe(true);
    expect(s.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: startOffer.actionId,
        clientKnownStateVersion: start.stateVersion,
        idempotencyKey: "stale-trodes-offer",
      }).ok,
    ).toBe(false);

    expect(
      replayEvents(start, s.eventLog.slice(start.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
  },
);
