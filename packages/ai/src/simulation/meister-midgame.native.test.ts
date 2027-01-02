import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  applyAction,
  createCorpTurnForecast,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { rankCorpPlans } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { forecastScoreWindows } from "./corp-score-windows";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  breakRdWall,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

function rewardWindow(cash: number, marks = 2, agenda = 424, blocker = false) {
  const state = meisterEMidgame({
    cash,
    clicks: 1,
    cards: [442],
    remote: false,
    multiAccess: false,
    corrosion: true,
    runnerCredits: 7,
    breaker: blocker,
  });
  const board = RealEngineFixtureBuilder.forState(state);
  board
    .withRezzedCorpIceOnServer("hq", 457)
    .withRezzedCorpIceOnServer("r1", 451)
    .withCorpRemoteRoot("r1", agenda, marks);
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}

it("checks pressure across a second Runner turn before committing the remaining scoring budget", () => {
  const start = rewardWindow(13, 0);
  start.runner.credits = 1;
  releaseAiMatchRuntime(start.matchId);
  try {
    const first = diagnose(start, "Maestro", corp, true, true);
    const c = first.summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(c).rows!;
    const advance = rows.find((row) => row.index === c.selected)!;
    expect(advance.attack.rd).toBe(0);
    expect(advance.schedule?.opportunity?.rdAfterSaving).toMatchObject({
      access: 1,
    });
    const savingRisk = rows.find(
      (row) =>
        row.index !== c.selected &&
        row.attack.rd === 0 &&
        row.schedule?.opportunity?.rdAfterSaving?.access === 1,
    )!;
    expect(
      c.offense?.find((row) => row.index === savingRisk.index)?.response,
    ).toBe("unproved");
    let state = play(first.state, read(first.state, "corp", "end_turn"));
    for (let i = 0; i < 4; i++)
      state = play(state, read(state, "runner", "gain_credit"));
    state = passRunnerAndDraw(state);
    expect(state.runner.credits).toBe(5);
    const second = diagnose(state, "Maestro", corp, true, true);
    const selected = second.summary.probe.search!.strategicChoice!;
    expect(selected.bindings[selected.selected]?.site).toBe("rd");
    const layer = validateCompetitionPriceReceipt(selected).rows!.find(
      (row) => row.index === selected.selected,
    )!;
    expect(layer.attack.rd).toBe(0);
    expect(layer.schedule).toMatchObject({
      kind: "next",
      jointRez: 7,
      opportunity: { spareCredits: 0 },
    });
    verifyReplay(start, second.state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([
  { marks: 0, kind: "second", turns: 2, free: 1 },
  { marks: 1, kind: "second", turns: 2, free: 2 },
  { marks: 2, kind: "next", turns: 1, free: 0 },
])(
  "prices the same five-counter project after $marks advances",
  ({ marks, kind, turns, free }) => {
    const state = rewardWindow(10, marks);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: corp,
    });
    const window = createCorpTurnForecast(state, true).wait();
    const schedule = forecastScoreWindows(
      input,
      window,
      0,
      undefined,
      undefined,
      true,
    )?.[0];
    expect(schedule).toMatchObject({
      kind,
      advance: 5 - marks,
      access: 0,
      funding: 0,
      points: 3,
      opportunity: {
        runnerTurns: turns,
        spareClicks: free,
        spareCredits: 5 + marks,
        remainingPoints: 4,
        reward: { status: "no_target" },
      },
    });
  },
);

it("checks the lost rez and actual R&D access after taking the tied credit", () => {
  // Prescribe the other opening, then let H make each scoring decision.
  const start = rewardWindow(5);
  const agenda = start.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  const scanner = start.corp.hq[0]!;
  releaseAiMatchRuntime(start.matchId);
  try {
    let state = play(start, read(start, "corp", "gain_credit"));
    state = play(state, read(state, "corp", "end_turn"));
    state = passRunnerAndDraw(state);
    for (let i = 0; i < 4; i++) {
      const result = diagnose(state, "Maestro", corp, true, true);
      expect(result.summary.owner).toBe("corp.score_agenda");
      state = result.state;
    }
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.corp.hq).toContain(scanner);
    expect(state.corp.credits).toBe(3);
    state = play(state, read(state, "corp", "end_turn"));
    state = breakRdWall(state);
    state = play(state, read(state, "runner", "access_card"));
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it.each([false, true])(
  "prepares a conditional score reward on the last free click (reverse %s)",
  (reverse) => {
    const initial = rewardWindow(5);
    const scanner = initial.corp.hq[0]!;
    const agenda = initial.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    releaseAiMatchRuntime(initial.matchId);
    try {
      const first = diagnose(initial, "Maestro", corp, true, true, reverse);
      const c = first.summary.probe.search!.strategicChoice!;
      expect(c.block).toBeNull();
      const { rows } = validateCompetitionPriceReceipt(c);
      expect(c.competition).toMatchObject({
        reason: "change",
        tieBreak: { method: "prepare_score_rez", selected: c.selected },
      });
      const held = rows!.find((r) => r.index === c.reference)!;
      const chosen = rows!.find((r) => r.index === c.selected)!;
      expect(c.offense?.find((r) => r.index === c.selected)).toMatchObject({
        response: "on_next_score",
        reason: "no_time_saved",
        threat: 0,
      });
      const corrupt = structuredClone(c);
      const tie =
        corrupt.competition && "tieBreak" in corrupt.competition
          ? corrupt.competition.tieBreak
          : undefined;
      if (tie?.method !== "prepare_score_rez")
        throw Error("missing reward receipt");
      tie.comparisons[0]!.delta++;
      expect(() => validateCompetitionPriceReceipt(corrupt)).toThrow(
        "corp_explanation:score_rez_tie",
      );
      expect(chosen.total).toBe(held.total);
      expect(chosen.attack).toEqual(held.attack);
      expect(chosen.attack).toMatchObject({
        terminal: false,
        rd: 1,
        maximum: 4,
      });
      expect(held.schedule?.opportunity?.reward?.status).toBe("no_target");
      expect(chosen.schedule?.opportunity).toMatchObject({
        runnerTurns: 1,
        spareClicks: 0,
        spareCredits: 1,
        remainingPoints: 4,
        reward: { status: "conditional_rd_stop", cost: 7, site: "rd" },
      });
      expect(first.summary.owner).toBe("corp.defend_servers");
      expect(
        first.state.corp.servers.find((s) => s.id === "rd")!.ice.at(-1),
      ).toBe(scanner);
      expect(first.state.corp.credits).toBe(4);
      expect(first.state.cardInstances[scanner]!.rezzed).toBe(false);
      if (reverse) return;
      // Fix the Runner pass and mandatory draw. Re-enter the controller
      // for each advance, scoring decision and mandatory target choice.
      let state = diagnose(first.state, "Maestro", corp, true, true).state;
      state = passRunnerAndDraw(state);
      for (let i = 0; i < 4; i++) {
        const action = diagnose(state, "Maestro", corp, true, true);
        expect(action.summary.owner).toBe("corp.score_agenda");
        expect(
          action.summary.legal.find((a) => a.id === action.summary.choice),
        ).toMatchObject({
          type: i === 3 ? "score_agenda" : "advance_card",
          source: agenda,
        });
        state = action.state;
      }
      expect(state.corp.scoreArea).toContain(agenda);
      expect(state.corp.credits).toBe(1);
      expect(state.cardInstances[scanner]!.rezzed).toBe(false);
      const input = buildAiDecisionInput(state, "corp", {
        profileId: "corp-maestro-v0.1-hard",
        difficulty: "hard",
        ownDeckSnapshot: corp,
        actionNumber: state.stateVersion,
        decisionId: `${state.matchId}:${state.stateVersion}:corp`,
      });
      const execution =
        residentPlanPortfolioSnapshot(input)!.executorInstanceId;
      const decision = chooseAiAction(
        input,
        simulationEngineRuntimeOptions(state, "corp"),
      );
      expect(decision.selectedChoices).toMatchObject({
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [`rez_${scanner}_fixed`],
      });
      expect(residentPlanPortfolioSnapshot(input)?.executorInstanceId).toBe(
        execution,
      );
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      if (!applied.ok) throw Error(applied.error.message);
      state = applied.state;
      expect(state.cardInstances[scanner]!.rezzed).toBe(true);
      expect(state.corp.credits).toBe(1);
      // Verify the exact stop at the follow-up window.
      state = play(state, read(state, "corp", "end_turn"));
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      expect(state.run?.encounteredIceId).toBe(scanner);
      expect(
        getLegalActions(state, "runner").some(
          (a) => a.type === "break_subroutine",
        ),
      ).toBe(false);
      state = play(state, read(state, "runner", "continue_run"));
      expect(state.run).toBeUndefined();
      verifyReplay(initial, state);
    } finally {
      releaseAiMatchRuntime(initial.matchId);
    }
  },
);

it.each([
  { cash: 3, marks: 2, agenda: 424, breaker: false },
  { cash: 5, marks: 1, agenda: 424, breaker: false },
  { cash: 5, marks: 2, agenda: 427, breaker: false },
  { cash: 5, marks: 2, agenda: 424, breaker: true },
  { cash: 8, marks: 2, agenda: 424, breaker: false },
])(
  "keeps the protection and timing tests for the score reward %j",
  ({ cash, marks, agenda, breaker }) => {
    const state = rewardWindow(cash, marks, agenda, breaker);
    const { summary } = diagnose(state, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const install = summary.legal.find(
      (a) => a.target === "rd" && a.definition === 442,
    )!;
    const slot = c.bindings.findIndex((b) => b.action === install.id);
    const { rows } = validateCompetitionPriceReceipt(c);
    const plan = rows!.find((row) => row.index === slot)!.schedule!;
    expect(c.competition).not.toMatchObject({
      tieBreak: { method: "prepare_score_rez" },
    });
    if (breaker) expect(plan.opportunity?.reward?.status).toBe("breakable");
    if (agenda !== 424) expect(plan.opportunity?.reward).toBeUndefined();
    if (cash === 8)
      expect(plan.opportunity?.reward?.status).toBe("already_reserved");
    if (cash === 3 || marks === 1) expect(plan.kind).toBe("second");
    if (cash === 3 || agenda !== 424 || breaker)
      expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
        "gain_credit",
      );
    if (marks === 1) {
      expect(summary.legal.find((a) => a.id === summary.choice)?.type).toBe(
        "advance_card",
      );
      expect(
        rows!.find((row) => row.index === c.selected)?.schedule?.kind,
      ).toBe("next");
    }
  },
);

it("measures both midgame score forts without overriding a terminal R&D obligation", () => {
  const state = meisterEMidgame();
  const { summary } = diagnose(state, "Maestro");
  const receipt = summary.probe.search!.strategicChoice!;
  expect(receipt).toMatchObject({
    block: "priority",
    protectedFortReview: true,
    values: null,
    selected: receipt.reference,
  });
  expect(receipt.competition).toBeUndefined();
  expect(receipt.bindings[receipt.selected]).toMatchObject({
    action: summary.choice,
    priority: "P2",
    site: "rd",
  });
  expect(
    receipt.options[receipt.selected]!.outlook?.after?.attack,
  ).toMatchObject({
    terminal: false,
    maximum: 3,
  });
  const observation = summary.observation!;
  const own = (definition: number) =>
    state.corp.hq.find(
      (id) => state.cardInstances[id]?.definitionId === definition,
    )!;
  for (const [site, destination, cash] of [
    ["r1", "r1", 16],
    ["new_remote", "r2", 17],
  ] as const) {
    const action = summary.legal.find(
      (a) => a.source === own(442) && a.target === site,
    )!;
    const slot = receipt.bindings.findIndex((b) => b.action === action.id);
    expect(receipt.bindings[slot]).toMatchObject({ site, priority: "P4" });
    expect(receipt.options[slot]).toMatchObject({
      role: "score",
      outlook: {
        after: { agendas: 1, attack: { terminal: true, maximum: 8 } },
      },
    });
    const path = observation.previews.find(
      (p) =>
        p.option === slot &&
        p.stop === "turn_complete" &&
        p.path.join("/") === "install_card/play_operation/install_card",
    );
    expect(path?.visit).toEqual(expect.any(Number));
    expect(path!.visit as number).toBeLessThanOrEqual(observation.searchLimit!);
    expect(path?.followUps.map(({ source, server }) => ({ source, server }))).toEqual([
      { source: own(493), server: null },
      { source: own(424), server: destination },
    ]);
    expect(path?.position?.after).toMatchObject({
      cash,
      clicks: 0,
      agendas: 1,
    });
    // Reproduce the exact three actions independently of the forecast.
    let actual = state;
    for (const [source, server] of [
      [own(442), site],
      [own(493), undefined],
      [own(424), destination],
    ] as const) {
      actual = play(
        actual,
        getLegalActions(actual, "corp").find(
          (a) => a.source === source && a.payload?.serverId === server,
        )!,
      );
    }
    expect(actual.corp.credits).toBe(cash);
    expect(
      actual.corp.servers.find((s) => s.id === destination)!.root,
    ).toContain(own(424));
    verifyReplay(state, actual);
  }
  expect(diagnose(state, "Oldboy").summary.choice).toBe(summary.choice);
  const control = diagnose(state, "Maestro", corp, false).summary;
  expect(control.choice).toBe(summary.choice);
  expect(control.probe.search?.strategicChoice?.bindings).toHaveLength(1);
});

it("retains the delegated agenda across both fort sites when HQ contains another agenda", () => {
  const state = meisterEMidgame({ multiple: true });
  const result = diagnose(state, "Maestro").summary;
  const receipt = result.probe.search!.strategicChoice!;
  const targets = receipt.bindings.map((b) => b.site);
  expect(targets.sort()).toEqual(["new_remote", "r1", "rd"]);
  const transfers = result.observation!.previews.filter(
    (p) =>
      p.stop === "turn_complete" &&
      p.path.join("/") === "install_card/play_operation/install_card",
  );
  expect(transfers).toHaveLength(2);
  expect(new Set(transfers.map((p) => p.followUps[1]!.source)).size).toBe(1);
  expect(transfers.map((p) => p.followUps[1]!.server).sort()).toEqual([
    "r1",
    "r2",
  ]);
});

it.each([{ breaker: true }, { cash: 8 }, { ice: 491 }, { clicks: 1 }])(
  "does not certify a midgame fort without an effective funded route %j",
  (params) => {
    const state = meisterEMidgame(params);
    const review = diagnose(state, "Maestro").summary.probe.search!
      .strategicChoice!;
    expect(review.block).toBe("priority");
    expect(review.bindings.map((x) => x.site)).toEqual(["rd"]);
    expect(review.protectedFortReview).toBeUndefined();
  },
);

it("offers both midgame forts once in a free comparison, independent of legal action order", () => {
  const state = meisterEMidgame({ multiAccess: false, runnerCredits: 1 });
  for (const reverse of [false, true]) {
    const { summary } = diagnose(state, "Maestro", corp, true, false, reverse);
    const receipt = summary.probe.search!.strategicChoice!;
    expect(receipt.block).toBeNull();
    expect(receipt.protectedFortReview).toBeUndefined();
    const forts = receipt.options.flatMap((o, slot) =>
      o.role === "score" ? [slot] : [],
    );
    const layers = forts.filter(
      (i) => receipt.options[i]!.provider === "defense",
    );
    expect(layers.map((i) => receipt.bindings[i]!.site).sort()).toEqual([
      "new_remote",
      "r1",
    ]);
    const trials = forts.filter((i) => receipt.bindings[i]!.additionalScore);
    expect(trials).toHaveLength(1);
    const trial = trials[0]!;
    expect(receipt.bindings[trial]!.site).toBe("r1");
    expect(receipt.options[trial]!.outlook!.steps.map((s) => s.type)).toEqual([
      "install_card",
      "advance_card",
      "advance_card",
    ]);
    const prices = receipt.competition!;
    if (!("searchCoverage" in prices))
      throw Error("missing comparison coverage");
    const coverage = prices.searchCoverage!;
    const exposed = receipt.options.findIndex(o => o.exposedInstall);
    expect(receipt.bindings[exposed]!.site).toBe("new_remote");
    expect(coverage[exposed]!.firstMeasured).toBe(true);
    expect(coverage.filter((c) => c.firstMeasured)).toHaveLength(17);
    expect(coverage.reduce((sum, c) => sum + c.visits, 0)).toBeLessThanOrEqual(
      Math.max(24, coverage.length * 4),
    );
    const draw = receipt.bindings.findIndex((b) =>
      summary.legal.some((a) => a.type === "draw_card" && a.id === b.action),
    );
    expect(coverage[draw]).toMatchObject({ visits: 0, firstMeasured: false });
    expect(receipt.options[draw]!.outlook?.stop).toBe("information_boundary");
    expect(prices.rows!.find((r) => r.index === trial)).toMatchObject({
      protected: false,
      contested: { funded: true, next: true },
    });
    for (const slot of forts) {
      const offer = receipt.bindings[slot]!;
      expect(
        receipt.bindings.filter((b) => b.action === offer.action),
      ).toHaveLength(1);
      expect(receipt.options[slot]!.outlook?.after?.agendas).toBe(1);
      expect(receipt.competition!.rows!.some((r) => r.index === slot)).toBe(
        true,
      );
    }
    validateCompetitionPriceReceipt(receipt);
  }
});

it.each([1, 7])(
  "can actually build the first midgame fort at %i runner credits",
  (runnerCredits) => {
    const opening = meisterEMidgame({
      multiAccess: false,
      runnerCredits,
      remote: false,
    });
    releaseAiMatchRuntime(opening.matchId);
    try {
      let state = opening;
      for (let click = 0; click < 3; click++) {
        const result = diagnose(state, "Maestro", corp, true, true);
        const { choice, legal, probe } = result.summary;
        if (click === 0) {
          const receipt = probe.search!.strategicChoice!;
          // Income first and ICE first can reach the same funded fort.
          // Bind the chosen head to the actual legal offer; the native end
          // below proves that the project was built within these three clicks.
          expect(receipt.bindings[receipt.selected]!.action).toBe(choice);
          expect(legal.some((a) => a.id === choice)).toBe(true);
          const priced = validateCompetitionPriceReceipt(receipt);
          expect(priced.leaders).toContain(receipt.selected);
          expect(priced.rows!.find((row) => row.index === receipt.selected))
            .toMatchObject({
              schedule: { access: 0, creditShortfall: 0, reason: "reachable" },
            });
        }
        state = result.state;
      }
      const fort = state.corp.servers.find((s) => s.id === "r1")!;
      expect(fort.ice).toContain(
        opening.corp.hq.find(
          (id) => opening.cardInstances[id]!.definitionId === 442,
        ),
      );
      expect(fort.root).toContain(
        opening.corp.hq.find(
          (id) => opening.cardInstances[id]!.definitionId === 424,
        ),
      );
      expect(state.corp.clicks).toBe(0);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it("does not lose a strictly superior midgame HQ transfer to a tie between its sites", () => {
  const opening = meisterEMidgame({ multiAccess: false });
  for (const reverse of [false, true]) {
    const { summary } = diagnose(
      opening,
      "Maestro",
      corp,
      true,
      false,
      reverse,
    );
    const receipt = summary.probe.search!.strategicChoice!;
    const { rows, leaders } = validateCompetitionPriceReceipt(receipt);
    expect(receipt.competition).toMatchObject({
      reason: "change",
      tieBreak: {
        method: "fort_install_cost",
        target: "score_fort",
        comparisons: [{ criterion: "install_cost", delta: 1 }],
      },
    });
    const forts = rows!.filter((r) => r.hqTransfer === "secured");
    expect(forts).toHaveLength(2);
    expect(forts[0]!.total).toBe(forts[1]!.total);
    expect(forts[0]!.total).toBeGreaterThan(
      rows!.find((r) => r.index === receipt.reference)!.total,
    );
    expect(leaders).toEqual([receipt.selected]);
    expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
      definition: 442,
      target: "new_remote",
    });
    // Equal values alone are insufficient. Changing the bound ICE or the
    // observed risk must preserve the unresolved tie.
    const options = receipt.options;
    expect(
      rankCorpPlans(rows!, receipt.reference, 7, options, String).reason,
    ).toBe("tie");
    const control = structuredClone({ rows: rows!, options });
    const first = control.rows.find((row) => row.index === forts[0]!.index)!;
    first.attack.maximum -= 1;
    expect(
      rankCorpPlans(
        control.rows,
        receipt.reference,
        7,
        control.options,
        () => "same",
      ).reason,
    ).toBe("tie");
  }
});

it("retains the midgame score owner's reasons after the gate must protect R&D", () => {
  const opening = meisterEMidgame();
  releaseAiMatchRuntime(opening.matchId);
  try {
    let state = diagnose(opening, "Maestro", corp, true, true).state;
    for (const clicks of [2, 1]) {
      const result = diagnose(state, "Maestro", corp, true, true);
      const { dispositions, legal, probe } = result.summary;
      const installs = legal.filter(
        (a) => a.definition === 424 && a.type === "install_card",
      );
      expect(installs).toHaveLength(2);
      for (const install of installs) {
        const reason = dispositions.find((d) => d.actionId === install.id)!;
        expect(reason.ownerModuleId).toBe("corp.score_agenda");
        const review = probe.independentActions!.reviews.find(
          (r) => r.actionId === install.id,
        );
        const offered = probe.search!.strategicChoice!.bindings.filter(
          (b) => b.action === install.id,
        );
        if (install.target === "r1") {
          // The ordinary portfolio is unchanged. The separate comparison
          // now has an owner, so the inventory must not offer it twice.
          expect(reason.evidenceCode).toBe(
            clicks === 2
              ? "corp_score_protection_required:r1"
              : "corp_last_click_score_install_deferred:r1",
          );
          expect(review).toMatchObject({
            owner: "existing",
            status: "existing",
            reason: "current_or_strategic_owner_route",
          });
          expect(offered).toHaveLength(1);
          expect(offered[0]).toMatchObject({ additionalScore: true });
        } else {
          expect(review).toMatchObject({
            owner: "corp.score_agenda",
            status: "unknown",
            reason: reason.evidenceCode,
          });
          expect(offered).toHaveLength(1);
          expect(offered[0]?.directAction).toBe(true);
          expect(probe.search!.strategicChoice!.actionReviews).toContainEqual(
            expect.objectContaining({
              action: install.id,
              reason: "priced",
            }),
          );
        }
      }
      state = result.state;
    }
    verifyReplay(opening, state);
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
});
