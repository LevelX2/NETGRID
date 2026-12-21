import {
  applyAction,
  createGameAfterSetup,
  createCorpTurnForecast,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import type { GameState, LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { standardSnapshot } from "./rd-express.test-support";
import { assertAiInputIsSideSafe } from "./side-safe-input";

import { prepareCorpDeck } from "../simulation";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import { projectCorpPosition } from "./corp-position-features";
import { createCorpStrategyRecorder } from "./corp-strategy-recorder";
import { preparePlanCompetition } from "./corp-plan-competition";
import { projectedPlanCheck } from "./corp-projected-plan-check";
import { requireCorpDomain } from "./corp-ice-competition";
import { rankCorpPlans } from "./corp-plan-ranking";

function play(s: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  expect(
    getLegalActions(s, action.side).some((a) => a.actionId === action.actionId),
  ).toBe(true);
  const r = applyAction(s, {
    matchId: s.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok) throw Error(r.error.message);
  expect(r.state.stateVersion).toBe(s.stateVersion + 1);
  expect(r.event.stateHashAfter).toBe(hashState(r.state));
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}

function position(
  credits: number,
  extra: number[] = [],
  hq = true,
  clicks = 1,
  rd = true,
) {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion");
  const runner = standardSnapshot("standard_runner_rd_express");
  const initial = createGameAfterSetup({
    seed: "corp-opening-lock-diagnostic",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  const s = play(
    initial,
    getLegalActions(initial, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const builder = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(444)
    .withCorpCredits(credits)
    .withRunnerCredits(5);
  if (hq) builder.withRezzedCorpIceOnServer("hq", 449);
  if (rd)
    builder
      .withRezzedCorpIceOnServer("rd", 491)
      .withRezzedCorpIceOnServer("archives", 450);
  for (const id of extra) builder.withCorpCardInHq(id);
  s.corp.clicks = clicks;
  expect(validateGameState(s).ok).toBe(true);
  return { s, snapshot };
}

function observe(
  { s, snapshot }: ReturnType<typeof position>,
  earlyFort: boolean,
  actions: 1 | 2 | 3 = 1,
) {
  releaseAiMatchRuntime(s.matchId);
  const recorder = createCorpStrategyRecorder(
    prepareCorpDeck(snapshot, "unlimited"),
  );
  function choose(s: GameState, index: number) {
    const ranking: CorpRankingProbe = {};
    const input = buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
      corpRankingProbe: ranking,
      actionNumber: index,
      decisionId: `opening-prebuild:${index}`,
    });
    expect(assertAiInputIsSideSafe(input)).toBe(true);

    const probe: CorpAgendaProbe = {};

    const request = recorder.beforeChoice(
      input,
      ranking,
      { probe, features: projectCorpPosition(input) },
      preparePlanCompetition(
        createCorpTurnForecast(s, true),
        projectedPlanCheck(s, input, snapshot, false),
        {
          mode: "plan_competition",
          centralDefense: true,
          hqHold: true,
          contestedInstall: true,
          developmentDiscount: 0.5,
          ...(earlyFort ? { earlyFort: true as const } : {}),
        },
      ),
    )!;
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(s),
      corpAgendaProbe: probe,
      corpStrategyRequest: request,
    });
    const domain = requireCorpDomain(probe.strategy!);
    const choice = domain.search.strategicChoice!;
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(choice.bindings[choice.selected]!.action).toBe(action.actionId);
    const end = play(s, action);
    expect(
      replayEvents(s, end.eventLog.slice(s.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(end),
    });
    return { action, choice, domain, end };
  }
  try {
    const first = choose(s, 1);
    const next = actions >= 2 ? choose(first.end, 2) : undefined;
    const third = actions === 3 && next ? choose(next.end, 3) : undefined;
    return { ...first, next, third };
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
}

it("identifies a tie between two R&D choices above the HQ reference", () => {
  const opening = position(13, [449, 405], false, 3, false);
  const { action, choice } = observe(opening, true);
  const { reason, rows, leaders } = choice.competition!;
  expect(reason).toBe("tie");
  expect(leaders.map((i) => choice.options[i]?.site)).toEqual(["rd", "rd"]);
  const hq = rows!.find((p) => p.index === choice.reference)!;
  for (const i of leaders)
    expect(rows!.find((p) => p.index === i)!.total).toBeGreaterThan(hq.total);
  expect(action.payload?.serverId).toBe("hq");
});

it.each([13, 10])(
  "compares the two centrals with building and using a scoring fort at %i credits",
  (credits) => {
    const opening = position(credits, [451, 405], false, 3, false);
    const { action, choice, next, third } = observe(opening, true, 3);
    expect(action.payload).toMatchObject({ placement: "ice", serverId: "rd" });
    expect(choice.options.every((o) => !o.outlook?.limited)).toBe(true);
    expect(
      choice.options.reduce((n, o) => n + (o.outlook?.nodes ?? 0), 0),
    ).toBeLessThanOrEqual(24);
    expect(next!.choice.hqTransfer).toBe(true);
    const prices = next!.choice.competition!.rows!;
    const moved = prices.find((p) => p.hqTransfer === "secured")!;
    const held = prices.find((p) => p.index === next!.choice.reference)!;
    expect(moved.attack).toMatchObject({ maximum: 0, exposure: 0, rez: 8 });
    if (credits === 13) {
      expect(moved.total - held.total).toBeCloseTo(3);
      // Keep exactly the measured price, but remove the transfer proof.
      const unproved = prices.map((p) =>
        p === moved ? { ...p, hqTransfer: "unproved" as const } : p,
      );
      expect(rankCorpPlans(unproved, held.index).reason).toBe(
        "hq_transfer_unproved",
      );
      expect(
        choice.options[choice.selected]?.outlook?.steps.map((s) => s.type),
      ).toEqual(["install_card", "install_card", "install_card"]);
      expect(next!.action.payload).toMatchObject({
        placement: "ice",
        serverId: "new_remote",
      });
      expect(third!.action.payload).toMatchObject({
        placement: "root",
        serverId: "r1",
      });
      expect(third!.end.corp.hq).toHaveLength(0);
      expect(third!.end.corp.servers.find((s) => s.id === "hq")?.ice).toEqual(
        [],
      );
      expect(third!.end.corp.servers.find((s) => s.id === "r1")).toMatchObject({
        ice: [next!.action.source],
        root: [third!.action.source],
      });
    } else {
      expect(moved.total).toBeCloseTo(held.total);
      expect(next!.action.payload?.serverId).toBe("hq");
    }
    expect(
      replayEvents(
        opening.s,
        third!.end.eventLog.slice(opening.s.eventLog.length),
      ),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(third!.end),
    });
  },
);
it("invests ahead of the first agenda while HQ holds nothing to steal", () => {
  const ready = position(10, [], false);
  const choice = observe(ready, true);
  expect(choice.action.payload?.serverId).toBe("new_remote");
  expect(choice.choice.options[choice.choice.reference]?.site).toBe("hq");
  const price = choice.choice.competition?.rows?.find(
    (r) => r.index === choice.choice.selected,
  );
  expect(price?.fort).toMatchObject({
    reason: "priced",
    demand: "second_agenda",
    jointRez: 4,
    funds: 6,
  });
  expect(price?.fort?.total).toBeGreaterThan(0);
  expect(ready.s.corp.hq).toHaveLength(1);
  const tight = observe(position(4, [], false), true);
  expect(tight.action.payload?.serverId).toBe("hq");
  const fort = tight.choice.competition?.rows?.find((r) => r.fort)?.fort;
  expect(fort).toMatchObject({ reason: "priced", tempo: 0, liquidity: -2 });
});

it("moves the sole HQ agenda behind the paid layer in two free decisions", () => {
  const fixture = position(10, [405], false, 2);
  const baseline = observe(fixture, false);
  expect(baseline.action.payload?.serverId).toBe("hq");
  const { action, choice, next } = observe(fixture, true, 2);
  expect(choice.hqTransfer).toBe(true);
  expect(choice.competition?.reason).toBe("change");
  expect(choice.bindings[choice.reference]?.priority).toBe("P3");
  expect(choice.bindings[choice.selected]).toMatchObject({
    priority: "P4",
    additionalDefense: true,
  });
  expect(action.payload).toMatchObject({
    placement: "ice",
    serverId: "new_remote",
  });
  const remote = choice.competition?.rows?.find(
    (r) => r.index === choice.selected,
  );
  expect(remote).toMatchObject({
    hqTransfer: "secured",
    attack: { rez: 4, maximum: 0, exposure: 0 },
  });
  expect(remote?.fort).toBeUndefined();
  expect(next!.action.payload).toMatchObject({
    placement: "root",
    serverId: "r1",
  });
  expect(next!.end.corp.hq).toHaveLength(0);
  expect(next!.end.corp.servers.find((s) => s.id === "r1")).toMatchObject({
    ice: [action.source],
    root: [next!.action.source],
  });
  const runner = play(
    next!.end,
    getLegalActions(next!.end, "corp").find((a) => a.type === "end_turn")!,
  );
  const run = play(
    runner,
    getLegalActions(runner, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!,
  );
  const rez = play(
    run,
    getLegalActions(run, "corp").find(
      (a) => a.type === "rez_ice" && a.source === action.source,
    )!,
  );
  expect(rez.corp.credits).toBe(6);
  const stopped = play(
    rez,
    getLegalActions(rez, "runner").find((a) => a.type === "continue_run")!,
  );
  expect(stopped.run).toBeUndefined();
  expect(
    replayEvents(fixture.s, stopped.eventLog.slice(fixture.s.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(stopped) });
});

it.each([
  { clicks: 1, cards: [405] },
  { clicks: 2, cards: [405, 432] },
])(
  "keeps HQ protection when the agenda risk cannot leave HQ with $clicks clicks and $cards",
  ({ clicks, cards }) => {
    const { action, choice } = observe(
      position(10, cards, false, clicks),
      true,
    );
    expect(choice.hqTransfer).toBeUndefined();
    expect(action.payload?.serverId).toBe("hq");
  },
);
it("counts the known scoring window only once and keeps draw order hidden", () => {
  const fixture = position(10, [405]);
  const first = observe(fixture, true);
  const price = first.choice.competition?.rows?.find((r) => r.fort)?.fort;
  expect(price).toMatchObject({
    reason: "priced",
    earlier: 1,
    tempo: 3,
    uses: [{ kind: "agenda", prepared: 2, deferred: null }],
  });
  const other = position(10, [405]);
  other.s.corp.rd.reverse();
  expect(validateGameState(other.s).ok).toBe(true);
  const second = observe(other, true);
  expect(second.choice.competition?.rows?.find((r) => r.fort)?.fort).toEqual(
    price,
  );
  expect(second.action.payload?.serverId).toBe(first.action.payload?.serverId);
});

it.each([10, 3])(
  "checks an early remote against the money click with %i credits",
  (credits) => {
    const fixture = position(credits);
    const closed = observe(fixture, false);
    const open = observe(fixture, true);
    expect(closed.domain.sites.gate).toBe("opening");
    expect(closed.action.type).toBe("gain_credit");
    expect(closed.choice.options.some((o) => o.role === "remote")).toBe(false);
    const c = open.choice;
    expect(c.iceSupply?.remote).toMatchObject({
      timing: "prebuild",
      actions: 1,
    });
    const fort = c.options.findIndex((o) => o.role === "remote");
    if (credits === 3) {
      expect(c.rejected.map((r) => r.reason)).toContain("early_fort_unfunded");
      expect(fort).toBe(-1);
      expect(open.action.type).toBe("gain_credit");
    } else {
      expect(fort).toBeGreaterThanOrEqual(0);
      expect(c.bindings[fort]).toMatchObject({
        priority: "P6",
        additionalDefense: true,
        alternativeSite: true,
      });
      expect(c.options[fort]).toMatchObject({
        provider: "defense",
        site: "new",
        installation: { rez: 4, shortfall: 0 },
      });
      expect(c.competition?.reason).toBe("change");
      expect(c.selected).toBe(fort);
      const price = c.competition?.rows?.find((r) => r.index === fort);
      expect(price?.fort).toMatchObject({
        reason: "priced",
        earlierScores: 4,
        cards: 48,
        tempo: 0.25,
        missing: 0,
      });
      expect(price?.components.fort).toBeCloseTo(0.25);
      expect(price?.total).toBeCloseTo(-2.75);
    }
    expect(c.options[c.reference]!.role).toBe("economy");
    if (credits === 3) expect(c.selected).toBe(c.reference);

    // Control the approach separately, without treating it as the free decision.
    const { s } = fixture;
    const legal = getLegalActions(s, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "new_remote" &&
        a.payload.placement === "ice",
    )!;
    const early = play(s, legal);
    const runner = play(
      early,
      getLegalActions(early, "corp").find((a) => a.type === "end_turn")!,
    );
    const run = play(
      runner,
      getLegalActions(runner, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      )!,
    );
    const rez = getLegalActions(run, "corp").find(
      (a) => a.type === "rez_ice" && a.source === legal.source,
    );
    expect(Boolean(rez)).toBe(credits >= 4);
    const end = rez ? play(run, rez) : run;
    expect(end.corp.credits).toBe(credits - (rez ? 4 : 0));
    expect(
      replayEvents(s, end.eventLog.slice(s.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(end),
    });
  },
  60000,
);
