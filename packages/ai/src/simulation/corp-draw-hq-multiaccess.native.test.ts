import { compareNativeDraw } from "./corp-draw-comparison.test-support";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { corpPlannedHqAccessCount } from "../corp/defense/corp-central-defense-facts-adapter";
import { corpServerAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const iceDefinition = 450;
const firstAgendaDefinition = 688;
const secondAgendaDefinition = 65;
const hqInterface = 341;

function step(s: GameState, a: LegalAction) {
  expect(a.expiresAtStateVersion).toBe(s.stateVersion);
  const next = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!next.ok) throw Error(next.error.code + ": " + next.error.message);
  expect(next.state.stateVersion).toBeGreaterThan(s.stateVersion);
  expect(validateGameState(next.state)).toEqual({ ok: true, errors: [] });
  return next.state;
}

function prepare(withInterface: boolean) {
  const corpDeck = DEMO_DECKS.demo_corp_001;
  const runnerDeck = DEMO_DECKS.demo_runner_001;
  const started = createGameAfterSetup({
    seed: "native-corp-draw-hq-multiaccess",
    corpDeck: {
      ...corpDeck,
      cards: [
        ...corpDeck.cards.filter(
          (c) =>
            ![
              iceDefinition,
              firstAgendaDefinition,
              secondAgendaDefinition,
            ].includes(c.id),
        ),
        ...[iceDefinition, firstAgendaDefinition, secondAgendaDefinition].map(
          (id) => ({ id, quantity: 1 }),
        ),
      ],
    },
    runnerDeck: {
      ...runnerDeck,
      cards: [
        ...runnerDeck.cards.filter((c) => c.id !== hqInterface),
        { id: hqInterface, quantity: 1 },
      ],
    },
  });
  const s = step(
    started,
    offered(started, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(s)
    .withCorpCredits(5)
    .withCorpHqSize(0)
    .withCorpCardInHq(firstAgendaDefinition)
    .withCorpCardInHq(secondAgendaDefinition)
    .withRunnerCardInGrip(hqInterface);
  const [agenda, hqAgenda] = s.corp.hq;
  if (!agenda || !hqAgenda) throw Error("missing agenda instances");
  const ice = s.corp.rd.find(
    (id) => s.cardInstances[id]?.definitionId === iceDefinition,
  );
  if (!ice) throw Error("missing ICE in R&D");
  s.corp.rd = [ice, ...s.corp.rd.filter((id) => id !== ice)];
  const source = s.runner.grip.find(
    (id) => s.cardInstances[id]?.definitionId === hqInterface,
  );
  if (!source) throw Error("missing HQ Interface");
  s.runner.grip = s.runner.grip.filter((id) => id !== source);
  // Only the public hardware changes between the two synthetic Runner setups.
  if (withInterface) {
    s.runner.rig.hardware.push(source);
    Object.assign(s.cardInstances[source]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  } else {
    s.runner.stack.push(source);
    s.cardInstances[source]!.zone = { side: "runner", zone: "stack" };
  }
  expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  return { s, ice, agenda, hqAgenda };
}

function playFixture(withInterface: boolean) {
  const { s, ice, agenda, hqAgenda } = prepare(withInterface);
  const comparison = compareNativeDraw(s, agenda, "new_remote", iceDefinition);
  expect(comparison.vsKeep).toMatchObject({
    hqExpectedIncrease: withInterface ? 0 : 1,
  });
  expect(comparison.withoutIce).toMatchObject({
    hq: {
      accesses: withInterface ? 2 : 1,
      expectedPoints: withInterface ? 2 : 1,
    },
  });
  const draw = offered(s, "corp", (a) => a.type === "draw_card");
  expect(createCorpTurnForecast(s).start(draw.actionId)).toEqual({
    known: false,
    reason: "information_boundary",
  });
  const drawn = step(s, draw);
  expect(drawn.corp.hq).toEqual([agenda, hqAgenda, ice]);

  for (const installIce of [true, false]) {
    const installAt = (
      state: GameState,
      source: string,
      placement: string,
      serverId: string,
    ) =>
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.placement === placement &&
          a.payload.serverId === serverId,
      );
    let staged = drawn;
    let projectedAgenda;
    let fort = "new_remote";
    if (installIce) {
      const install = installAt(drawn, ice, "ice", fort);
      const forecast = createCorpTurnForecast(drawn).start(install.actionId);
      if (!forecast.known) throw Error(forecast.reason);
      staged = step(drawn, install);
      const built = staged.corp.servers.find((server) =>
        server.ice.includes(ice),
      );
      if (!built) throw Error("missing native new fort");
      fort = built.id;
      const actual = installAt(staged, agenda, "root", fort);
      const continuation = forecast.continuations.find((c) =>
        c.matches(actual),
      );
      if (!continuation)
        throw Error("missing native bound agenda continuation");
      projectedAgenda = continuation.project();
    }
    const install = installAt(staged, agenda, "root", fort);
    projectedAgenda ??= createCorpTurnForecast(staged).start(install.actionId);
    if (!projectedAgenda.known) throw Error(projectedAgenda.reason);
    if (!projectedAgenda.runnerWindow.complete)
      throw Error(projectedAgenda.runnerWindow.reason);
    const placed = step(staged, install);
    const currentFort = placed.corp.servers.find((server) =>
      server.root.includes(agenda),
    );
    if (!currentFort) throw Error("missing actual installed agenda");
    expect(currentFort.ice).toEqual(installIce ? [ice] : []);
    expect(placed.corp.hq).toEqual(installIce ? [hqAgenda] : [hqAgenda, ice]);
    expect(placed.corp.clicks).toBe(installIce ? 0 : 1);
    const start = step(
      placed,
      offered(placed, "corp", (a) => a.type === "end_turn"),
    );
    const input = nativeInput(start, "corp");
    const quote = input.playerView.corpCentralAccessQuotes?.find(
      (q) => q.serverId === "hq",
    );
    const allowed = withInterface ? 2 : 1;
    const reachable = Math.min(start.corp.hq.length, allowed);
    expect(quote).toMatchObject({
      stateVersion: start.stateVersion,
      effectiveAccessCount: allowed,
      sourceDefinitionIds: withInterface ? [hqInterface] : [],
    });
    expect(corpPlannedHqAccessCount(input)).toBe(allowed);
    expect(
      input.playerView.own.gripOrHq.find((c) => c.instanceId === hqAgenda)
        ?.agendaPoints,
    ).toBe(2);
    expect(corpServerAgendaExposure(input, "hq")).toEqual({
      expectedPoints: installIce || withInterface ? 2 : 1,
      maximumPoints: 2,
    });

    const target = currentFort.id;
    const assess = (
      view: Parameters<typeof assessCorpAgendaProtectionWindow>[1],
    ) =>
      assessCorpAgendaProtectionWindow(
        input,
        view,
        target,
        { creditBreakdown: [], hardClickReserve: 0 },
        { numerator: 0, denominator: 1 },
        0,
      );
    const predicted = projectedAgenda.runnerWindow.projectedView;
    const forecastFort = predicted.servers.find((f) => f.id === target);
    const liveFort = input.playerView.servers.find((f) => f.id === target);
    expect(forecastFort?.root.map((c) => c.instanceId)).toEqual([agenda]);
    expect(forecastFort?.ice.map((c) => c.instanceId)).toEqual(
      installIce ? [ice] : [],
    );
    expect(
      forecastFort?.ice.map((c) =>
        c.effectiveRezCostQuote?.complete
          ? c.effectiveRezCostQuote.finalCredits
          : undefined,
      ),
    ).toEqual(
      liveFort?.ice.map((c) =>
        c.effectiveRezCostQuote?.complete
          ? c.effectiveRezCostQuote.finalCredits
          : undefined,
      ),
    );
    expect(predicted.own.credits).toBe(start.corp.credits);
    expect(assess(predicted)).toMatchObject({
      knowledge: "known",
      protection: {
        runnerAccessSuccessProbability: {
          numerator: installIce ? 0 : 1,
          denominator: 1,
        },
      },
    });
    expect(assess(input.playerView)).toMatchObject({
      knowledge: "known",
      protection: {
        runnerAccessSuccessProbability: {
          numerator: installIce ? 0 : 1,
          denominator: 1,
        },
      },
    });

    let end = step(
      start,
      offered(
        start,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    let committed: string[] | undefined;
    const accessed: string[] = [];
    for (let i = 0; end.run && i < 16; i++) {
      if (end.run.breach && !committed) {
        committed = end.run.breach.queue
          .filter((entry) => entry.zone === "hq")
          .map((entry) => entry.cardInstanceId);
        expect(
          getPlayerView(end, "corp").corpCurrentCentralAccessQuote,
        ).toMatchObject({
          stateVersion: end.stateVersion,
          serverId: "hq",
          accessCount: reachable,
        });
      }
      const next = offered(end, end.activeSide, (a) =>
        [
          "continue_run",
          "access_card",
          "steal_agenda",
          "decline_trash",
        ].includes(a.type),
      );
      end = step(end, next);
      if (next.type === "access_card") {
        const receipt = end.eventLog.at(-1)?.privatePayload?.runner
          ?.legalAction as
          | { payload?: { accessedCardId?: unknown } }
          | undefined;
        const id = receipt?.payload?.accessedCardId;
        if (typeof id !== "string")
          throw Error("missing native HQ access receipt");
        accessed.push(id);
      }
    }
    expect(end.run).toBeUndefined();
    expect(committed).toHaveLength(reachable);
    expect(accessed).toEqual(committed);
    expect(new Set(accessed).size).toBe(reachable);
    expect(start.corp.hq).toEqual(expect.arrayContaining(accessed));
    expect(end.runner.scoreArea.includes(hqAgenda)).toBe(
      accessed.includes(hqAgenda),
    );
    expect(
      getPlayerView(end, "runner").own.agendaPoints -
        getPlayerView(start, "runner").own.agendaPoints,
    ).toBe(accessed.includes(hqAgenda) ? 2 : 0);
    if (installIce || withInterface) expect(accessed).toContain(hqAgenda);
    if (!installIce && withInterface) expect(accessed).toContain(ice);
    const replay = replayEvents(s, end.eventLog.slice(s.eventLog.length));
    expect(replay.ok, replay.errors.join("\n")).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(end));
  }
}

it.each([false, true])(
  "binds HQ exposure and distinct native accesses with HQ Interface installed: %s",
  playFixture,
);
