import {
  createGameAfterSetup,
  createCorpTurnForecast,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { createForecastQuote, createMaestroQuote } from "../runtime/maestro-forecast";
import { bindPlanForecast, maestroDecisionOptions } from "../runtime/maestro";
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
import { requireCorpDomain } from "./corp-ice-competition";
import { rankCorpPlans } from "./corp-plan-ranking";
import { diagnose } from "./meister-money-clicks.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";

function position(
  credits: number,
  extra: number[] = [],
  hq = true,
  clicks = 1,
  rd = true,
  reuse?: { broken: boolean },
) {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion");
  const runner = standardSnapshot("standard_runner_rd_express");
  const runnerDeck = buildEngineDeck(runner);
  const initial = createGameAfterSetup({
    seed: "corp-opening-lock-diagnostic",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: reuse?.broken
      ? {
          ...runnerDeck,
          cards: [...runnerDeck.cards, { id: 233, quantity: 1 }],
        }
      : runnerDeck,
  });
  let s = play(
    initial,
    getLegalActions(initial, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  if (reuse) {
    RealEngineFixtureBuilder.forState(s).withCorpHqSize(0);
    for (let i = 0; i < 3; i++) {
      s = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "end_turn")!,
      );
      s = play(
        s,
        getLegalActions(s, "runner").find((a) => a.type === "end_turn")!,
      );
      s = play(
        s,
        getLegalActions(s, "corp").find((a) => a.type === "mandatory_draw")!,
      );
    }
    expect(s.turnSerial).toBeGreaterThan(4);
  }
  const builder = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(reuse?.broken ? 451 : 444)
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
  scoreHorizon = false,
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

    const bound = bindPlanForecast(input, createForecastQuote(s, input, snapshot, true));
    const request = recorder.beforeChoice(
      input,
      ranking,
      { probe, features: projectCorpPosition(input) },
      preparePlanCompetition(
        bound.forecast,
        bound.review(false),
        {
          mode: "plan_competition",
          centralDefense: true,
          hqHold: true,
          contestedInstall: true,
          developmentDiscount: 0.5,
          ...(earlyFort ? { earlyFort: true as const } : {}),
          ...(scoreHorizon ? { scoreHorizon: true as const } : {}),
        },
      ),
    )!;
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(s, "corp"),
      corpAgendaProbe: probe,
      corpStrategyRequest: request,
    });
    const domain = requireCorpDomain(probe.strategy!);
    const choice = domain.search.strategicChoice!;
    // The projected payload can add risk quotes or omit engine metadata.
    // Verify the exact command, cost and destination against fresh actions.
    const action = getLegalActions(s, "corp").find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    const projected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const { payload, ...binding } = action;
    expect(projected).toMatchObject(binding);
    for (const key of ["cardId", "placement", "serverId"] as const)
      expect(projected.payload?.[key]).toBe(payload?.[key]);
    const selected = choice.bindings[choice.selected]!;
    expect(selected.action).toBe(action.actionId);
    if (choice.hqTransfer && choice.selected !== choice.reference) {
      expect(probe.resolution).toMatchObject({
        kind: "plan",
        actionId: selected.action,
        candidateId: selected.candidate,
        planId: selected.plan,
      });
      const winner = domain.search.heads.find(
        (h) => h.candidate === selected.candidate,
      );
      expect(winner).toMatchObject({
        priority: selected.priority,
        rootPlan: selected.root,
        module:
          action.payload?.placement === "root"
            ? "corp.score_agenda"
            : "corp.defend_servers",
      });
    }
    const end = play(s, action);
    verifyReplay(s, end);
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

// The setup ends with a real score. The simulation decides afresh
// with an empty root, the original ICE and a different agenda in HQ.
it("converts a protected fort after the opening and finishes the funded agenda", () => {
  const { s, snapshot } = position(12, [405], true, 1, true, { broken: false });
  let state = s;
  const agenda = s.corp.hq.find(id => s.cardInstances[id]!.definitionId === 405)!;
  const steps = [];
  for (let i = 0; i < 12 && !state.corp.scoreArea.includes(agenda); i++) {
    if (!state.corp.clicks && !getLegalActions(state, "corp").some(a => a.type === "score_agenda")) {
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "end_turn"));
      state = play(state, read(state, "corp", "mandatory_draw"));
    }
    const result = diagnose(state, "Maestro", snapshot, true, i > 0);
    const chosen = result.summary.legal.find(a => a.id === result.summary.choice)!;
    steps.push([chosen.type, chosen.mode, chosen.target]);
    state = result.state;
  }
  expect(steps.slice(0, 2)).toEqual([
    ["install_card", "ice", "new_remote"],
    ["install_card", "root", "r1"],
  ]);
  expect(state.corp.scoreArea).toContain(agenda);
  verifyReplay(s, state);
});

function afterFirst(
  credits: number,
  clicks: number,
  layer: "active" | "inactive" | "broken" | "rd_open",
  agenda = 405,
) {
  const broken = layer === "broken" || layer === "rd_open";
  const fixture = position(credits, [agenda], false, clicks, true, { broken });
  const { s } = fixture;
  const b = RealEngineFixtureBuilder.forState(s).withCorpRemoteRoot(
    "r1",
    432,
    5,
  );
  if (broken) {
    b.withRunnerProgramInstalled(233).withRezzedCorpIceOnServer("r1", 449);
    if (layer === "broken") {
      // The builder would move the first copy from HQ. Use the other
      // Endless Corridor in this deck to cover R&D against Dwarf.
      const spare = s.corp.rd.find(
        (id) => s.cardInstances[id]!.definitionId === 451,
      )!;
      expect(spare).toBeDefined();
      s.corp.rd.splice(s.corp.rd.indexOf(spare), 1);
      s.corp.servers.find((site) => site.id === "rd")!.ice.push(spare);
      Object.assign(s.cardInstances[spare]!, {
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        faceup: true,
        rezzed: true,
      });
    }
  } else if (layer === "active") b.withRezzedCorpIceOnServer("r1", 451);
  else b.withCorpIceOnServer("r1", 451);
  expect(validateGameState(s).errors).toEqual([]);
  const score = getLegalActions(s, "corp").find(
    (a) => a.type === "score_agenda",
  )!;
  const next = play(s, score);
  expect(next.corp.scoreArea).toContain(score.source);
  expect(next.corp.servers.find((site) => site.id === "r1")).toMatchObject({
    root: [],
    ice: s.corp.servers.find((site) => site.id === "r1")!.ice,
  });
  return { ...fixture, s: next, start: s };
}

it.each([
  [405, 1],
  [405, 2],
  [424, 2],
  [431, 1],
])("reuses the paid layer for agenda %i with %i clicks", (agenda, clicks) => {
  const f = afterFirst(11, clicks, "active", agenda);
  expect(observe(f, false).action.payload?.serverId).toBe("hq");
  const { action, choice, end, next } = observe(f, true, clicks === 2 ? 2 : 1);
  expect(choice.hqTransfer).toBe(true);
  const row = choice.competition!.rows!.find((p) => p.reuse)!;
  const install = getLegalActions(f.s, "corp").find(
    (a) => a.actionId === choice.bindings[row.index]!.action,
  )!;
  if (agenda === 405)
    expect(choice.bindings[row.index]?.reopenedForReuse).toBe(true);
  expect(install.payload).toMatchObject({ placement: "root", serverId: "r1" });
  expect(end.cardInstances[install.source]!.definitionId).toBe(agenda);
  expect(row).toMatchObject({
    hqTransfer: "secured",
    reuse: { layers: 1, active: 1, added: false },
    attack: { maximum: 0, exposure: 0 },
  });
  expect(row.fort).toBeUndefined();
  // Check the direct alternative independently. With two clicks the
  // incumbent can now complete the identical install after covering HQ.
  const direct = play(f.s, install);
  expect(direct.corp.credits).toBe(11);
  expect(direct.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([]);
  verifyReplay(f.start, direct);
  if (clicks === 1) {
    expect(action).toEqual(install);
    expect(choice.selected).toBe(row.index);
    return;
  }
  const held = choice.competition!.rows!.find(
    (p) => p.index === choice.reference,
  )!;
  expect(held.total).toBeCloseTo(row.total);
  expect(choice.competition!.reason).toBe("tie");
  expect(choice.selected).toBe(choice.reference);
  expect(action.payload).toMatchObject({ placement: "ice", serverId: "hq" });
  expect(next!.action).toMatchObject({
    type: "install_card",
    source: install.source,
  });
  expect(next!.action.payload?.serverId).toBe("r1");
  verifyReplay(f.start, next!.end);
  if (agenda === 405) {
    expect(row.total).toBeCloseTo(24.25);
    expect(
      held.endings!.find((e) => e.path[1] === "gain_credit")?.total,
    ).toBeCloseTo(21.25);
    const directNext = observe({ ...f, s: direct }, true);
    expect(directNext.action).toMatchObject({
      type: "advance_card",
      source: install.source,
    });
    verifyReplay(f.start, directNext.end);
  }
});

it("binds the horizon to the actual reused agenda and rechecks the next free click", () => {
  const f = afterFirst(11, 2, "active", 405);
  const { choice, next } = observe(f, true, 2, true);
  const selected = choice.competition!.rows!.find((p) => p.reuse)!;
  const action = getLegalActions(f.s, "corp").find(
    (a) => a.actionId === choice.bindings[selected.index]!.action,
  )!;
  expect(selected).toMatchObject({
    hqTransfer: "secured",
    schedule: {
      kind: "second",
      advance: 4,
      jointRez: 0,
      funding: 0,
      access: 0,
      afterSaving: { creditsGained: 4, access: 0 },
      turns: [
        { counters: 3, remaining: 1 },
        { counters: 1, remaining: 0 },
      ],
    },
  });
  expect(action.payload).toMatchObject({ placement: "root", serverId: "r1" });
  const installed = play(f.s, action);
  const developed = observe({ ...f, s: installed }, true, 1, true);
  expect(developed.action).toMatchObject({
    type: "advance_card",
    source: action.source,
  });
  expect(developed.end.cardInstances[action.source]?.advancementCounters).toBe(1);
  verifyReplay(f.start, developed.end);
  expect(next!.action).toMatchObject({ type: "install_card", source: action.source });
  verifyReplay(f.start, next!.end);
});

it.each([4, 8])(
  "requires a fresh reserve for unrezzed ICE with %i credits",
  (credits) => {
    const f = afterFirst(credits, 2, "inactive");
    const { choice, action, next } = observe(f, true, credits === 8 ? 2 : 1);
    const row = choice.competition!.rows!.find((p) => p.reuse);
    expect(row).toMatchObject({
      reuse: { layers: 1, active: 0, added: false },
      attack: { rez: 4 },
    });
    expect(choice.competition?.reason).toBe("tie");
    expect(action.payload?.serverId).toBe("hq");
    if (credits === 8) {
      expect(row?.hqTransfer).toBe("secured");
      // The control without future click funding has four free credits
      // after rez. It cannot reserve all five advances on the final click.
      expect(next!.action.type).toBe("gain_credit");
      verifyReplay(f.start, next!.end);
      // The live horizon can earn the fifth credit, then advance five
      // times in the remaining six-click window. Require the actual install.
      const withHorizon = observe(f, true, 2, true);
      expect(withHorizon.next!.action.payload).toMatchObject({
        placement: "root",
        serverId: "r1",
      });
      const later = withHorizon.next!.choice;
      expect(
        later.competition!.rows!.find((p) => p.index === later.selected),
      ).toMatchObject({
        attack: { rez: 4, maximum: 0 },
        schedule: { advance: 5, jointRez: 4, funding: 1, kind: "second" },
      });
      verifyReplay(f.start, withHorizon.next!.end);
    }
  },
);

it("adds a different second layer and installs the agenda on the next free click", () => {
  const f = afterFirst(10, 2, "broken");
  const { action, choice, end, next } = observe(f, true, 2);
  expect(action.payload).toMatchObject({ placement: "ice", serverId: "r1" });
  expect(end.corp.credits).toBe(9);
  const row = choice.competition!.rows!.find(
    (p) => p.index === choice.selected,
  )!;
  expect(row).toMatchObject({
    hqTransfer: "secured",
    reuse: { layers: 1, active: 1, added: true },
    attack: { rez: 4, maximum: 0 },
  });
  expect(next!.action.payload).toMatchObject({
    placement: "root",
    serverId: "r1",
  });
  const second = next!.end;
  expect(second.corp.servers.find((s) => s.id === "r1")!.ice).toHaveLength(2);
  expect(second.corp.servers.find((s) => s.id === "hq")!.ice).toHaveLength(0);
  // A prescribed approach tests affordability separately from both choices.
  const runner = play(
    second,
    getLegalActions(second, "corp").find((a) => a.type === "end_turn")!,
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
  expect(rez.corp.credits).toBe(5);
  const stop = play(
    rez,
    getLegalActions(rez, "runner").find((a) => a.type === "continue_run")!,
  );
  expect(stop.run).toBeUndefined();
  verifyReplay(f.start, stop);
});

it("keeps HQ cover below the two-layer budget or with an exposed R&D", () => {
  const short = observe(afterFirst(9, 2, "broken"), true);
  expect(short.action.payload?.serverId).toBe("hq");
  expect(short.choice.options.some((o) => o.role === "score")).toBe(false);
  const open = observe(afterFirst(14, 2, "rd_open"), true);
  expect(open.action.payload?.serverId).toBe("hq");
  expect(open.choice.competition?.reason).toBe("hq_transfer_unproved");
});

it.each([false, true])(
  "chooses cheaper R&D cover above HQ regardless of hand order (reverse %s)",
  (reverse) => {
    const opening = position(13, [449, 405], false, 3, false);
    if (reverse) opening.s.corp.hq.reverse();
    const { action, choice, next, third } = observe(opening, true, 3);
    const result = choice.competition!;
    const tie = "tieBreak" in result ? result.tieBreak : undefined;
    expect(result.reason).toBe("change");
    expect(tie?.linearLeaders.map((i) => choice.options[i]?.site)).toEqual([
      "rd",
      "rd",
    ]);
    expect(tie).toMatchObject({
      method: "comparison",
      selected: choice.selected,
      target: "rd",
      comparisons: [{ criterion: "cover_cost", delta: 3 }],
    });
    const hq = result.rows!.find((p) => p.index === choice.reference)!;
    for (const i of tie!.linearLeaders)
      expect(result.rows!.find((p) => p.index === i)!.total).toBeGreaterThan(
        hq.total,
      );
    expect(action.payload?.serverId).toBe("rd");
    expect(opening.s.cardInstances[action.source!]!.definitionId).toBe(449);
    expect(next!.action.payload?.serverId).toBe("new_remote");
    expect(third!.action.payload?.serverId).toBe("r1");
  },
);

it("retains the reference when the tie lacks comparable evidence or the incumbent shares the lead", () => {
  const { choice } = observe(position(13, [449, 405], false, 3, false), true);
  const { reference, options } = choice;
  const rows = choice.competition!.rows!;
  const known = rankCorpPlans(rows, reference, undefined, options);
  expect(known.reason).toBe("change");
  const { selected: first, linearLeaders } = known.tieBreak!;
  const other = linearLeaders.find((i) => i !== first);
  const candidate = rows.find((p) => p.index === first)!;
  const rerank = (patch: Partial<typeof candidate>) =>
    rankCorpPlans(
      rows.map((p) => (p === candidate ? { ...p, ...patch } : p)),
      reference,
      undefined,
      options,
    );
  expect(rerank({ centralTarget: "hq" }).reason).toBe("tie");
  expect(rerank({ protected: false }).reason).toBe("unfunded");
  const equal = options.map((o, i) => (i === other ? options[first]! : o));
  const identical = rows.map((p) =>
    p.index === other ? { ...candidate, index: p.index } : p,
  );
  expect(rankCorpPlans(identical, reference, undefined, equal).reason).toBe(
    "tie",
  );
  expect(
    rankCorpPlans(
      rows.map((p) =>
        p.index === reference ? { ...p, total: candidate.total } : p,
      ),
      reference,
      undefined,
      options,
    ).reason,
  ).toBe("tie");
  const incomplete = options.map((o, i) =>
    i === other && o.outlook
      ? { ...o, outlook: { ...o.outlook, limited: true } }
      : o,
  );
  expect(rankCorpPlans(rows, reference, undefined, incomplete).reason).toBe(
    "tie",
  );
});

it("only transfers the bound ICE between comparable, funded, safe central routes", () => {
  const opening = position(13, [451, 405], false, 3, false);
  const { choice } = observe(opening, true);
  const { reference, options, bindings, selected } = choice;
  const rows = choice.competition!.rows!;
  const actions = getLegalActions(opening.s, "corp");
  const source = (i: number) =>
    actions.find((a) => a.actionId === bindings[i]!.action)?.source;
  const other = rows.find(
    (r) => r.centralTarget === "rd" && r.index !== selected,
  )!;
  const rank = (prices = rows, offers = options, iceAt = source) =>
    rankCorpPlans(prices, reference, undefined, offers, iceAt);
  expect(rank()).toMatchObject({
    reason: "change",
    tieBreak: { method: "reference_ice", selected },
  });
  expect(rank(rows, options, () => source(reference)).reason).toBe("tie");
  for (const missing of [reference, selected, other.index]) {
    const iceAt = (i: number) => (i === missing ? undefined : source(i));
    expect(rank(rows, options, iceAt).reason).toBe("tie");
  }
  expect(
    rank(
      rows,
      options.map((o, i) =>
        i === other.index && o.outlook
          ? { ...o, outlook: { ...o.outlook, limited: true } }
          : o,
      ),
    ).reason,
  ).toBe("tie");

  // Preserve the link between each price and its own projected attack.
  function vary(
    which: "other" | "both",
    risk: { remote?: number; exposure?: number; rez?: number },
  ) {
    const offers = options.map((o, i) => {
      if (
        !o.outlook?.after.attack ||
        (i !== other.index && !(which === "both" && i === selected))
      )
        return o;
      const after = o.outlook.after;
      const attack = { ...o.outlook.after.attack, ...risk };
      return { ...o, outlook: { ...o.outlook, after: { ...after, attack } } };
    });
    const prices = rows.map((r) => ({
      ...r,
      attack: offers[r.index]!.outlook!.after.attack!,
    }));
    return rank(prices, offers).reason;
  }
  expect(vary("other", { remote: 1 })).toBe("tie");
  expect(vary("other", { rez: 9 })).toBe("tie");
  expect(vary("both", { exposure: 1 })).toBe("increased_risk");
  expect(
    rank(
      rows.map((r) => (r.index === selected ? { ...r, protected: false } : r)),
    ).reason,
  ).toBe("unfunded");
});

// These openings have a safe, funded alternative. Check the actual prices
// independently of the ordering of candidates and the planner's initial pick.
function expectOpeningChoice(
  choice: ReturnType<typeof observe>["choice"],
  action: ReturnType<typeof observe>["action"],
) {
  const result = choice.competition!;
  const rows = result.rows!;
  const selected = rows.find((row) => row.index === choice.selected)!;
  const prior = rows.find((row) => row.index === choice.reference)!;
  const best = Math.max(...rows.map((row) => row.total));
  expect(rows.length).toBeGreaterThanOrEqual(2);
  expect(best - selected.total).toBeLessThanOrEqual(1e-9);
  if (best - prior.total <= 1e-9) {
    expect(choice.selected).toBe(choice.reference);
    if (rows.some((row) => row !== prior && best - row.total <= 1e-9))
      expect(result.reason).toBe("tie");
  } else {
    expect(result.reason).toBe("change");
    expect(selected.total).toBeGreaterThan(prior.total);
  }
  expect(choice.bindings[selected.index]!.action).toBe(action.actionId);
  const site = choice.options[selected.index]!.site;
  expect(action.payload).toMatchObject({
    placement: "ice",
    serverId: site === "new" ? "new_remote" : site,
  });
  return selected;
}

it.each([13, 10])(
  "compares the two centrals with building and using a scoring fort at %i credits",
  (credits) => {
    const opening = position(credits, [451, 405], false, 3, false);
    const { action, choice, next, third } = observe(opening, true, 3);
    const selected = expectOpeningChoice(choice, action);
    const rows = choice.competition!.rows!;
    const hq = rows.find((p) => p.centralTarget === "hq")!;
    const rd = rows.find((p) => p.centralTarget === "rd")!;
    expect(hq.attack.hq).toBe(0);
    expect(rd.attack.rd).toBe(0);
    expect(rows).toHaveLength(4);
    for (const row of rows)
      expect(row.attack).toMatchObject({ maximum: 0, exposure: 0, rez: 8 });
    const main = rows.find((row) => row.index === choice.reference)!;
    expect(main.centralTarget).toBe("hq");
    expect(selected.centralTarget).toBe(credits === 10 ? "hq" : "rd");
    if (credits === 10) {
      expect(choice.competition).toMatchObject({ reason: "tie" });
      expect(choice.competition!.leaders).toHaveLength(4);
      expect(next!.action.payload?.serverId).toBe("rd");
      expect(third!.action.type).toBe("draw_card");
    } else {
      expect(choice.competition).toMatchObject({
        reason: "change",
        tieBreak: {
          method: "reference_ice",
          target: "rd",
          selected: selected.index,
          linearLeaders: rows
            .filter((r) => r.centralTarget === "rd")
            .map((r) => r.index),
          comparisons: [{ criterion: "equal", delta: 0 }],
        },
      });
      const prior = getLegalActions(opening.s, "corp").find(
        (a) => a.actionId === choice.bindings[choice.reference]!.action,
      )!;
      expect(action.source).toBe(prior.source);
      expect(next!.action.payload?.serverId).toBe("new_remote");
      expect(third!.action.payload?.placement).toBe("root");
      expect(
        third!.end.cardInstances[third!.action.source!]!.definitionId,
      ).toBe(405);
    }
    expect(choice.options.every((o) => !o.outlook?.limited)).toBe(true);
    expect(
      choice.options.reduce((n, o) => n + (o.outlook?.nodes ?? 0), 0),
    ).toBeLessThanOrEqual(24);
    verifyReplay(opening.s, third!.end);

    // Keep the transfer scenario covered even when HQ wins the opening.
    let afterRd = next!;
    let last = third!;
    if (selected.centralTarget !== "rd") {
      const alternative = getLegalActions(opening.s, "corp").find(
        (a) => a.actionId === choice.bindings[rd.index]!.action,
      )!;
      expect(alternative.payload).toMatchObject({
        placement: "ice",
        serverId: "rd",
      });
      const s = play(opening.s, alternative);
      const continuation = observe({ ...opening, s }, true, 2);
      afterRd = continuation;
      last = continuation.next!;
      verifyReplay(opening.s, last.end);
    }
    expect(afterRd.choice.hqTransfer).toBe(true);
    const prices = afterRd.choice.competition!.rows!;
    const moved = prices.find((p) => p.hqTransfer === "secured")!;
    const held = prices.find((p) => p.index === afterRd.choice.reference)!;
    expect(moved.attack).toMatchObject({ maximum: 0, exposure: 0, rez: 8 });
    expect(held.index).not.toBe(moved.index);
    const winner = expectOpeningChoice(afterRd.choice, afterRd.action);
    expect([moved, held]).toContain(winner);

    // Control the margin independently of the current strategy weights.
    const pair = prices.filter((p) => p === held || p === moved);
    const tied = pair.map((p) => ({ ...p, total: held.total }));
    expect(rankCorpPlans(tied, held.index).reason).toBe("tie");
    const preferred = pair.map((p) =>
      p === moved ? { ...p, total: held.total + 1 } : p,
    );
    expect(rankCorpPlans(preferred, held.index)).toMatchObject({
      reason: "change",
      leaders: [moved.index],
    });
    const unproved = preferred.map((p) =>
      p.index === moved.index ? { ...p, hqTransfer: "unproved" as const } : p,
    );
    expect(rankCorpPlans(unproved, held.index).reason).toBe(
      "hq_transfer_unproved",
    );
    if (winner === moved) {
      expect(afterRd.action.payload).toMatchObject({
        placement: "ice",
        serverId: "new_remote",
      });
      const fort = last.end.corp.servers.find((server) =>
        server.ice.includes(afterRd.action.source!),
      )!;
      expect(last.action.payload).toMatchObject({
        placement: "root",
        serverId: fort.id,
      });
      expect(last.end.corp.hq).toHaveLength(0);
      expect(fort.root).toEqual([last.action.source]);
    } else {
      expect(
        afterRd.end.corp.servers.find((s) => s.id === "hq")!.ice,
      ).toContain(afterRd.action.source);
    }
  },
);

it.each([
  { credits: 10, bothOpen: false, reverse: false },
  { credits: 4, bothOpen: false, reverse: false },
  { credits: 10, bothOpen: true, reverse: false },
  { credits: 13, bothOpen: true, reverse: false },
  { credits: 10, bothOpen: true, reverse: true },
  { credits: 13, bothOpen: true, reverse: true },
])(
  "Maestro agrees with the H comparison at $credits credits (both centrals open: $bothOpen, reverse continuations: $reverse)",
  ({ credits, bothOpen, reverse }) => {
    const fixture = bothOpen
      ? position(credits, [451, 405], false, 3, false)
      : position(credits, [], false);
    const reference = observe(fixture, true, 1, true);
    const { s, snapshot } = fixture;
    const options = simulationEngineRuntimeOptions(s, "corp");
    try {
      const input = buildAiDecisionInput(s, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: snapshot,
        actionNumber: 1,
        decisionId: "opening-prebuild:1",
      });
      const preview = (corpAgendaProbe: CorpAgendaProbe) =>
        chooseAiAction(input, {
          ...options,
          persistTacticalPlanMemory: false,
          corpAgendaProbe,
        });
      const quote = createMaestroQuote(s, input, snapshot);
      let swaps = 0;
      const maestro = maestroDecisionOptions(
        input,
        (query) => {
          const reply = structuredClone(quote(structuredClone(query)));
          if (
            reverse &&
            query.kind === "start" &&
            reply.kind === "step" &&
            reply.value.known
          ) {
            const moves = reply.value.continuations;
            const at = (site: string) =>
              moves.findIndex(
                (m) => m.type === "install_card" && m.server === site,
              );
            const h = at("hq"),
              r = at("rd");
            if (h >= 0 && r >= 0) {
              expect(moves[h]!.source).toBe(moves[r]!.source);
              [moves[h], moves[r]] = [moves[r]!, moves[h]!];
              swaps++;
            }
          }
          return reply;
        },
        preview,
      );
      const decision = chooseAiAction(input, { ...options, ...maestro });
      // The three unprotected servers and a new fort are distinct for
      // both ICE. The free credit and the agenda also receive forecasts.
      expect(swaps).toBe(reverse ? 10 : 0);
      expect(decision.actionId).toBe(reference.action.actionId);
      const resolution = maestro.corpAgendaProbe?.resolution;
      expect(resolution).toMatchObject({
        kind: "plan",
        actionId: reference.action.actionId,
        stateVersion: s.stateVersion,
        stepId: expect.any(String),
        routeKey: expect.any(String),
      });
      const domain = requireCorpDomain(maestro.corpAgendaProbe!.strategy!);
      const choice = domain.search.strategicChoice!;
      const selected = expectOpeningChoice(choice, reference.action);
      if (bothOpen) {
        // Compare every legal start, including both Archives layers
        // and the free credit. Keep all four original central prices.
        const rows = choice.competition!.rows!;
        expect(rows).toHaveLength(9);
        expect(choice.actionReviews?.map((row) => row.action)).toEqual(
          input.legalActions.map((a) => a.actionId),
        );
        const moves = rows.map((r) =>
          input.legalActions.find((a) => a.actionId === choice.bindings[r.index]!.action)!,
        );
        expect(moves.filter((m) => m.type === "gain_credit")).toHaveLength(1);
        expect(moves.filter((m) => m.payload?.serverId === "archives")).toHaveLength(2);
        for (const priced of reference.choice.competition!.rows!) {
          const id = reference.choice.bindings[priced.index]!.action;
          const same = rows.filter(
            (r) => choice.bindings[r.index]!.action === id,
          );
          expect(same.map((r) => r.total)).toEqual([priced.total]);
        }
        const added = rows.filter(
          (r) => choice.options[r.index]!.site === "new",
        );
        expect(added).toHaveLength(2);
        for (const r of added) {
          expect(choice.options[r.index]!.role).toBe("score");
          expect(choice.options[r.index]!.outlook!.after.agendas).toBe(1);
          expect(r.total).toBeLessThan(selected.total);
          expect(r.attack.maximum).toBeGreaterThan(selected.attack.maximum);
        }
        expect(
          choice.options.reduce((n, o) => n + (o.outlook?.nodes ?? 0), 0),
        ).toBeLessThanOrEqual(Math.max(24, 4 * choice.options.length));
        expect(
          choice.competition!.rows!.map((row) => row.centralTarget),
        ).toEqual(expect.arrayContaining(["hq", "rd"]));
        expect(selected.attack).toMatchObject({
          maximum: 0,
          exposure: 0,
          rez: 8,
        });
      } else {
        expect(choice.options.map((option) => option.site)).toEqual(
          expect.arrayContaining(["hq", "new"]),
        );
        expect(
          choice.competition!.rows!.find((row) => row.fort)?.fort,
        ).toMatchObject({ reason: "priced", jointRez: 4, funds: credits - 4 });
      }
      expect(
        domain.search.heads.find(
          (head) =>
            resolution?.kind === "plan" &&
            head.candidate === resolution.candidateId,
        )?.module,
      ).toBe("corp.defend_servers");
      const end = play(s, reference.action);
      verifyReplay(s, end);
    } finally {
      releaseAiMatchRuntime(s.matchId);
    }
  },
);

it("keeps all Maestro replies independent of hidden piles and rejects injected simulation matchers", () => {
  const { s, snapshot } = position(10, [], false, 3);
  const twin = structuredClone(s);
  const first = s.corp.rd[0]!;
  const other = twin.corp.rd.findIndex(
    id => s.cardInstances[id]!.definitionId !== s.cardInstances[first]!.definitionId,
  );
  expect(other).toBeGreaterThan(0);
  [twin.corp.rd[0], twin.corp.rd[other]] = [twin.corp.rd[other]!, first];
  twin.runner.stack.reverse();
  function observe(state: GameState) {
    releaseAiMatchRuntime(state.matchId);
    const input = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: snapshot, difficulty: "hard", actionNumber: 1,
      decisionId: "forecast-hidden-piles",
    });
    const quote = createMaestroQuote(state, input, snapshot);
    const draw = input.legalActions.find(a => a.type === "draw_card")!.actionId;
    const head = input.legalActions.find(a => a.type === "gain_credit")!.actionId;
    const start = quote({ kind: "start", head });
    if (start.kind !== "step" || !start.value.known) throw Error("missing_credit_forecast");
    const handle = start.value.continuations.find(a => a.type === "gain_credit")!.handle;
    const queries = bindPlanForecast(input, createForecastQuote(state, input, snapshot, true));
    const review = queries.review(false);
    const projected = queries.forecast.start(head);
    if (!projected.known) throw Error("missing_projection");
    expect(queries.forecast.start(draw)).toMatchObject({ known: false });
    let inspected = 0;
    const injected = { matches: () => { inspected++; return false; } };
    expect(() => review(draw, [injected], projected.view)).toThrow("maestro:foreign_path");
    expect(inspected).toBe(0);
    expect(() => review(draw, [], projected.view)).toThrow("maestro:uncertified_prefix");
    expect(typeof review(head, [], projected.view)).toBe("function");
    return {
      input,
      context: quote({ kind: "context" }),
      wait: quote({ kind: "wait" }),
      unknown: quote({ kind: "start", head: draw }),
      start,
      next: quote({ kind: "next", handle }),
      position: quote({ kind: "position", head, path: [handle] }),
    };
  }
  try {
    expect(observe(twin)).toStrictEqual(observe(s));
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
});

it("never opens projected plan inputs for a draw or an unvisited continuation", () => {
  const { s, snapshot } = position(10, [], false, 3);
  try {
    const input = buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
      actionNumber: 1,
      decisionId: "forecast-binding",
    });
    const quote = createMaestroQuote(s, input, snapshot);
    const preview = () => {
      throw Error("unexpected_preview");
    };
    expect(() =>
      maestroDecisionOptions(
        {
          ...input,
          decisionId: "other",
          playerView: {
            ...input.playerView,
            own: { ...input.playerView.own, clicks: 2 },
          },
        },
        quote,
        preview,
      ),
    ).toThrow("maestro:context_binding");
    const draw = input.legalActions.find(
      (a) => a.type === "draw_card",
    )!.actionId;
    expect(quote({ kind: "start", head: draw })).toMatchObject({
      kind: "step",
      value: { known: false },
    });
    expect(() => quote({ kind: "position", head: draw, path: [] })).toThrow(
      "maestro:uncertified_prefix",
    );
    const head = input.legalActions.find(
      (a) => a.type === "gain_credit",
    )!.actionId;
    const step = quote({ kind: "start", head });
    if (step.kind !== "step" || !step.value.known)
      throw Error("missing_credit_forecast");
    const handle = step.value.continuations.find(
      (a) => a.type === "gain_credit",
    )!.handle;
    expect(() => quote({ kind: "position", head, path: [handle] })).toThrow(
      "maestro:uncertified_prefix",
    );
    expect(quote({ kind: "next", handle })).toMatchObject({
      kind: "step",
      value: { known: true },
    });
    const projection = quote({ kind: "position", head, path: [handle] });
    if (projection.kind !== "position") throw Error("missing_projection");
    expect(assertAiInputIsSideSafe(projection.value)).toBe(true);
    expect(projection.value.playerView.own).toMatchObject({
      credits: 12,
      clicks: 1,
    });
    expect(() =>
      quote({ kind: "position", head: draw, path: [handle] }),
    ).toThrow("maestro:uncertified_prefix");
    expect(() =>
      createMaestroQuote(s, input, snapshot)({ kind: "next", handle }),
    ).toThrow("maestro:unknown_option");
    expect(() =>
      createMaestroQuote(
        { ...s, stateVersion: s.stateVersion + 1 },
        input,
        snapshot,
      ),
    ).toThrow("maestro:input_binding");
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
});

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
  verifyReplay(fixture.s, stopped);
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
    verifyReplay(s, end);
  },
  60000,
);
