import { describe, expect, it } from "vitest";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

import {
  hotPlugFixture,
  openHotPlug,
} from "../../../../../tests/cards/hot-plug-bay/fixture";

const prototype = 1178;

function setup(target: "rd" | "hq" = "rd", iceId = 456) {
  let s = createGameAfterSetup({
    seed: "rip-r001-required-install-run",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: prototype, quantity: 1 },
        ...[227, 264, 266, 282].map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 456, quantity: 1 },
        { id: 449, quantity: 1 },
        { id: 464, quantity: 1 },
        { id: 544, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 5;
  s.runner.clicks = 1;
  s.corp.credits = 10;
  putCorpIceOnServer(s, target, iceId);
  const card = moveRunnerCardCopyToGrip(s, prototype);
  const install = () =>
    apply(s, "runner", (a) => a.type === "install_card" && a.source === card);
  return { s, card, install };
}

describe("required run from an installed program", () => {
  it("only offers exact legal forts after installation, honors zero clicks and goes through the normal decoder encounter and replay", () => {
    const { s, card, install } = setup();
    expect(
      getLegalActions(s, "runner").every(
        (a) => a.payload?.requiredInstallRun === undefined,
      ),
    ).toBe(true);
    let next = install();
    expect(next.runner).toMatchObject({ credits: 4, clicks: 0 });
    expect(next.runner.rig.programs).toContain(card);
    expect(next.run).toBeUndefined();
    const actions = getLegalActions(next, "runner");
    expect(actions.map((a) => a.payload?.serverId).sort()).toEqual([
      "archives",
      "hq",
      "rd",
    ]);
    expect(
      actions.every(
        (a) =>
          a.type === "start_run" &&
          a.source === card &&
          a.costs.every((c) => !c.clicks) &&
          a.payload?.requiredInstallRun === "start",
      ),
    ).toBe(true);
    expect(getLegalActions(next, "corp")).toEqual([]);
    const ordinary = getLegalActions(s, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!;
    expect(
      applyAction(next, {
        matchId: next.matchId,
        side: "runner",
        actionId: ordinary.actionId,
        clientKnownStateVersion: next.stateVersion,
      }).ok,
    ).toBe(false);
    expect(JSON.stringify(getPlayerView(next, "runner"))).not.toContain(
      "Filter",
    );
    for (const side of ["runner", "corp"] as const)
      expect(
        getPlayerView(next, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({
        requiredInstallRun: "pending",
        sourceDefinitionId: prototype,
      });
    next = apply(next, "runner", (a) => a.payload?.serverId === "rd");
    expect(next.run?.attackedServerId).toBe("rd");
    expect(next.runner.clicks).toBe(0);
    expect(next.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
    for (const side of ["runner", "corp"] as const)
      expect(
        getPlayerView(next, side).publicEvents.some(
          (event) =>
            event.publicPayload.requiredInstallRun === "start" &&
            event.publicPayload.serverId === "rd" &&
            event.publicPayload.sourceDefinitionId === prototype,
        ),
      ).toBe(true);
    next = apply(next, "corp", (a) => a.type === "rez_ice");
    const payment = getLegalActions(next, "runner").find(
      (a) => a.type === "break_subroutine" && a.source === card,
    );
    expect(payment?.costs).toEqual([{ credits: 1 }]);
    next = apply(next, "runner", (a) => a.actionId === payment?.actionId);
    expect(next.runner.credits).toBe(3);
    expect(next.run?.brokenSubroutineIndexes).toContain(0);
    expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(s, next.eventLog.slice(s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
  });

  it("does not break Wall subroutines even after paying for strength", () => {
    const { card, install } = setup("hq", 449);
    let next = install();
    next = apply(next, "runner", (a) => a.payload?.serverId === "hq");
    next = apply(next, "corp", (a) => a.type === "rez_ice");
    const pump = getLegalActions(next, "runner").find(
      (a) => a.type === "pump_breaker" && a.source === card,
    );
    if (pump) {
      next = apply(next, "runner", (a) => a.actionId === pump.actionId);
      expect(next.runner.credits).toBe(3);
    }
    expect(
      getLegalActions(next, "runner").filter(
        (a) => a.type === "break_subroutine" && a.source === card,
      ),
    ).toEqual([]);
  });

  it("offers a real remote and pays the start tax after installation, not an ordinary run click", () => {
    const { s, install } = setup();
    const tax = putCorpRootInRemote(s, 544);
    s.cardInstances[tax]!.rezzed = true;
    s.cardInstances[tax]!.faceup = true;
    s.runner.credits = 2;
    let next = install();
    const offers = getLegalActions(next, "runner");
    expect(offers.map((a) => a.payload?.serverId).sort()).toEqual([
      "archives",
      "hq",
      "r1",
      "rd",
    ]);
    expect(
      offers.every((a) => a.costs[0]?.credits === 1 && !a.costs[0]?.clicks),
    ).toBe(true);
    next = apply(next, "runner", (a) => a.payload?.serverId === "r1");
    expect(next.run?.attackedServerId).toBe("r1");
    expect(next.runner).toMatchObject({ credits: 0, clicks: 0 });
    const replay = replayEvents(s, next.eventLog.slice(s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
  });

  it("requires sufficient strength for a Code Gate and charges one credit per +1 and break", () => {
    const { s, card, install } = setup("rd", 464);
    s.runner.credits = 7;
    let next = apply(install(), "runner", (a) => a.payload?.serverId === "rd");
    next = apply(next, "corp", (a) => a.type === "rez_ice");
    for (let strength = 0; strength < 4; strength++) {
      expect(
        getLegalActions(next, "runner").some(
          (a) => a.type === "break_subroutine" && a.source === card,
        ),
      ).toBe(false);
      const pump = getLegalActions(next, "runner").find(
        (a) => a.type === "pump_breaker" && a.source === card,
      )!;
      expect(pump.costs[0]?.credits).toBe(1);
      next = apply(next, "runner", (a) => a.actionId === pump.actionId);
    }
    next = apply(
      next,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === card,
    );
    expect(next.runner.credits).toBe(1);
    expect(next.run?.brokenSubroutineIndexes).toContain(0);
  });

  it("waits for the real MU replacement and records the public triggered run on resolution", () => {
    const { s, card } = setup();
    const [old] = [227, 264, 266, 282].map((id) =>
      installRunnerProgramForTest(s, id),
    );
    const waiting = apply(
      s,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === card &&
        a.payload?.runnerProgramTrashBeforeInstall === true,
    );
    expect(waiting.pendingChoice).toBeDefined();
    expect(waiting.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
    expect(waiting.runner.rig.programs).not.toContain(card);
    const ready = applyChoice(waiting, "runner", `card_${old}`);
    expect(ready.runner.rig.programs).toContain(card);
    expect(ready.runner.heap).toContain(old);
    expect(ready.runner.credits).toBe(4);
    expect(
      getLegalActions(ready, "runner").every(
        (a) => a.payload?.requiredInstallRun === "start",
      ),
    ).toBe(true);
    for (const side of ["runner", "corp"] as const)
      expect(
        getPlayerView(ready, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "required_install_run_pending",
            sourceDefinitionId: prototype,
          }),
        ]),
      );
    expect(
      replayEvents(s, ready.eventLog.slice(s.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(ready));
  });

  it("does not overwrite an existing run when Hot-Plug Bay installs the program before an encounter", () => {
    const f = openHotPlug(
      hotPlugFixture(false, "Filter", false, "AutoCyph™ Prototype"),
    );
    const next = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.payload?.cardId === f.program,
    );
    expect(next.run?.runId).toBe(f.state.run?.runId);
    expect(next.run?.attackedServerId).toBe("hq");
    expect(next.runner.rig.programs).toContain(f.program);
    expect(
      getLegalActions(next, "runner").every(
        (a) => a.payload?.requiredInstallRun !== "start",
      ),
    ).toBe(true);
    let finished = next;
    for (let step = 0; finished.run && step < 12; step++) {
      const offers = getLegalActions(finished, finished.activeSide);
      const closing = [
        "jack_out",
        "resolve_subroutine",
        "continue_run",
        "decline_rez",
        "decline_trash",
        "access_card",
      ]
        .map((type) => offers.find((a) => a.type === type))
        .find((a) => a !== undefined);
      if (!closing)
        throw Error(
          `No native end path: ${JSON.stringify(offers.map((a) => a.type))}`,
        );
      finished = apply(
        finished,
        closing.side,
        (a) => a.actionId === closing.actionId,
      );
    }
    expect(finished.run).toBeUndefined();
    const required = getLegalActions(finished, "runner");
    expect(required).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: f.program,
          payload: expect.objectContaining({
            requiredInstallRun: "start",
            serverId: "rd",
          }),
        }),
      ]),
    );
    expect(
      required.every((a) => a.payload?.requiredInstallRun === "start"),
    ).toBe(true);
    const second = apply(
      finished,
      "runner",
      (a) => a.payload?.serverId === "rd",
    );
    expect(second.run?.runId).not.toBe(next.run?.runId);
    expect(second.runner.clicks).toBe(finished.runner.clicks);
    expect(
      replayEvents(f.state, second.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(second));
  });

  it("does not expose a run when installation was unaffordable, and resolves a genuine all-fort restriction without charging a click", () => {
    const { s, card, install } = setup();
    s.runner.credits = 0;
    expect(
      getLegalActions(s, "runner").some(
        (a) => a.source === card && a.type === "install_card",
      ),
    ).toBe(false);
    s.runner.credits = 1;
    s.runnerTurnFlags!.runnerRunLockCreditCost = 2;
    let next = install();
    const offers = getLegalActions(next, "runner");
    expect(offers).toHaveLength(1);
    expect(offers[0]?.payload?.requiredInstallRun).toBe("unavailable");
    next = apply(
      next,
      "runner",
      (a) => a.payload?.requiredInstallRun === "unavailable",
    );
    expect(next.runner).toMatchObject({ credits: 0, clicks: 0 });
    expect(next.run).toBeUndefined();
    expect(next.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
  });
});
