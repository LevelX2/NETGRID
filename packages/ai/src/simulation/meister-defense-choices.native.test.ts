import { createCorpTurnForecast, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { corpServerProtectionClaims } from "../corp/defense/corp-server-protection-reserve";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { compareFundedDefense } from "./corp-funded-window";
import { forecastScoreWindows } from "./corp-score-windows";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  developmentPosition,
  chooseRunDefense,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

function installed(cash: number, corrosion = false) {
  const root = developmentPosition({
    cards: [405, 451, 529],
    cash,
    clicks: 1,
    corrosion,
    multiAccess: false,
    runnerCredits: 7,
  });
  RealEngineFixtureBuilder.forState(root).withCorpRemoteRoot("r1", 424, 2);
  expect(validateGameState(root).errors).toEqual([]);
  return root;
}

function siteComparison(root: GameState, reverse = false) {
  const { summary, state } = diagnose(
    root,
    "Maestro",
    corp,
    true,
    false,
    reverse,
  );
  const c = summary.probe.search!.strategicChoice!;
  const rows = validateCompetitionPriceReceipt(c).rows!;
  const source = root.corp.hq.find(
    (i) => root.cardInstances[i]!.definitionId === 451,
  )!;
  const site = (id: string) => {
    const install = read(root, "corp", "install_card", source, id);
    const index = c.bindings.findIndex((b) => b.action === install.actionId);
    const row = rows.find((r) => r.index === index)!;
    const after = c.options[index]!.outlook!.after;
    expect(row.attack.exposure).toBe(after.attack!.exposure);
    expect(row.attack.maximum).toBe(after.attack!.maximum);
    return { install, row, after };
  };
  return { summary, state, source, site };
}

function attack(s: GameState, server: string) {
  const wait = play(s, read(s, "corp", "end_turn"));
  return play(wait, read(wait, "runner", "start_run", undefined, server));
}

// The three placements are alternatives for the very same physical copy.
// Only the free choice spends the click. Other runs below are controlled.
it.each([false, true])(
  "rechecks the same layer against the visible rig (Corrosion %s)",
  (corrosion) => {
    const root = installed(5, corrosion);
    const old = diagnose(root, "Oldboy");
    expect(
      old.summary.legal.find((a) => a.id === old.summary.choice),
    ).toMatchObject(
      corrosion
        ? { type: "install_card", definition: 529, target: "new_remote" }
        : { type: "advance_card", definition: 424 },
    );
    const { summary, state, source, site } = siteComparison(root);
    const fort = site("r1"),
      hq = site("hq"),
      rd = site("rd");
    for (const { after } of [fort, hq, rd]) {
      expect(after.cash).toBe(4);
      expect(after.attack?.rd).toBe(0);
    }
    const wall = root.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
    if (corrosion) {
      expect(summary.choice).toBe(fort.install.actionId);
      expect(summary.owner).toBe("corp.maestro_action");
      expect(state.corp.servers.find((s) => s.id === "r1")!.ice.at(-1)).toBe(
        source,
      );
      expect(fort.after.attack).toMatchObject({ hq: 1, remote: 0, rez: 4 });
      expect(hq.after.attack).toMatchObject({ hq: 0, remote: 1, rez: 4 });
      expect(rd.after.attack).toMatchObject({ hq: 1, remote: 1, rez: 0 });
      for (const [option, server] of [
        [fort, "r1"],
        [hq, "hq"],
      ] as const) {
        expect(option.after.defenseBudget!.alternatives[0]).toMatchObject({
          paid: [{ source, server, credits: 4 }],
          free: 0,
        });
      }
      expect(fort.row.total).toBeGreaterThan(hq.row.total);
      expect(hq.row.total).toBeGreaterThan(rd.row.total);
    } else {
      expect(summary.choice).toBe(read(root, "corp", "gain_credit").actionId);
      const costs = fort.after.defenseBudget!.alternatives;
      expect(costs[0]).toMatchObject({
        paid: [{ source: wall, server: "r1", credits: 1 }],
        free: 3,
      });
      expect(costs.find((a) => a.rez === 4)).toMatchObject({
        paid: [{ source, server: "r1", credits: 4 }],
        free: 0,
      });
    }
    const placed = corrosion ? state : play(root, fort.install);
    expect(placed.corp.credits).toBe(4);
    for (const bot of ["Maestro", "Oldboy"] as const) {
      releaseAiMatchRuntime(root.matchId);
      let run = attack(placed, "r1");
      const outer = chooseRunDefense(run, bot);
      expect(actions(run, "corp", "rez_ice", source)).toHaveLength(1);
      if (!corrosion) {
        expect(outer.type).toBe("decline_rez");
        run = play(run, outer);
        run = play(run, read(run, "runner", "continue_run"));
      }
      const paid = corrosion ? outer : chooseRunDefense(run, bot);
      expect(paid).toMatchObject({
        type: "rez_ice",
        source: corrosion ? source : wall,
      });
      run = play(run, paid);
      expect(run.corp.credits).toBe(fort.after.free);
      run = play(run, read(run, "runner", "continue_run"));
      expect(run.run).toBeUndefined();
      expect(actions(run, "runner", "access_card")).toHaveLength(0);
      verifyReplay(root, run);
    }
    releaseAiMatchRuntime(root.matchId);
  },
);

it("keeps an unfunded layer separate from a funded installation after a basic credit", () => {
  const root = installed(4, true);
  const { summary, site } = siteComparison(root);
  const { install, after } = site("r1");
  expect(summary.choice).not.toBe(install.actionId);
  expect(after.attack).toMatchObject({ remote: 1, rez: 0 });
  const agenda = root.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  let run = attack(play(root, install), "r1");
  expect(actions(run, "corp", "rez_ice", install.source)).toHaveLength(0);
  for (let i = 0; i < 2; i++) {
    const skip = chooseRunDefense(run);
    expect(skip.type).toBe("decline_rez");
    run = play(run, skip);
    run = play(run, read(run, "runner", "continue_run"));
  }
  run = play(run, read(run, "runner", "access_card"));
  run = play(run, read(run, "runner", "steal_agenda"));
  expect(run.runner.scoreArea).toContain(agenda);
  verifyReplay(root, run);
  const start = installed(4, true);
  start.corp.clicks = 2;
  const funded = play(start, read(start, "corp", "gain_credit"));
  const fresh = siteComparison(funded, true);
  expect(fresh.summary.choice).toBe(fresh.site("r1").install.actionId);
  expect(fresh.state.corp.credits).toBe(4);
  verifyReplay(start, fresh.state);
});

it.each([12, 13, 14])(
  "charges an affordable HQ tax only if it preserves the scoring deadline at %i credits",
  (cash) => {
    const root = installed(cash, true);
    const { summary, state, site, source } = siteComparison(root, cash === 13);
    const fort = site("r1");
    expect(summary.choice).toBe(fort.install.actionId);
    expect(summary.owner).toBe("corp.defend_servers");
    const end = fort.after;
    const full = cash >= 13;
    const bill = end.defenseBudget!;
    expect(bill).toMatchObject({
      required: 9,
      available: cash - 1,
      restricted: !full,
    });
    expect(bill.alternatives).toHaveLength(4);
    const both = bill.alternatives.find((a) => a.rez === 9)!;
    const local = bill.alternatives.find((a) => a.rez === 4)!;
    expect(both.free).toBe(cash - 10);
    expect(local.paid).toEqual([{ server: "r1", source, credits: 4 }]);
    expect(local.competing).toBe(!full);
    expect(both.competing).toBe(true);
    expect(local.scoreReserve).toEqual(
      full ? undefined : { server: "r1", credits: 3 },
    );
    expect(local.exposure).toBe(both.exposure);
    expect(local.development > both.development).toBe(!full);
    expect(bill.alternatives[0]).toBe(full ? both : local);
    expect(end.horizon?.scoring).toMatchObject({
      free: full ? cash - 10 : 7,
      jointRez: full ? 9 : 4,
      installed: [{ points: 3, kind: "next", access: 0 }],
    });
    const agenda = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    const wall = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    // The same engine action remains affordable in both cases.
    const hq = attack(state, "hq");
    expect(actions(hq, "corp", "rez_ice", wall)).toHaveLength(1);
    const reply = chooseRunDefense(hq);
    expect(reply.type).toBe(full ? "rez_ice" : "decline_rez");
    const response = play(hq, reply);
    expect(response.corp.credits).toBe(cash - 1 - (full ? 5 : 0));
    verifyReplay(root, response);
    // Independent controlled attack on the actual scoring site. A budget
    // for the other fort does not spend anything if HQ isn't attacked.
    let run = attack(state, "r1");
    const defend = chooseRunDefense(run);
    expect(defend).toMatchObject({ type: "rez_ice", source });
    run = play(run, defend);
    run = play(run, read(run, "runner", "continue_run"));
    expect(run.run).toBeUndefined();
    expect(run.corp.credits).toBe(cash - 5);
    verifyReplay(root, run);
    const later = play(run, read(run, "runner", "start_run", undefined, "hq"));
    // After an actual stop an inactive inner layer cannot claim another
    // credit just because the already protected fort still contains an agenda.
    const protectedSites = corpServerProtectionClaims(
      buildAiDecisionInput(later, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
      }),
    );
    expect(protectedSites.stoppedWithoutRez).toContain("r1");
    expect(actions(later, "corp", "rez_ice", wall)).toHaveLength(1);
    let nextTurn = run;
    for (const bot of ["Maestro", "Oldboy"] as const) {
      releaseAiMatchRuntime(root.matchId);
      const follow = chooseRunDefense(later, bot);
      expect(follow.type).toBe(full ? "rez_ice" : "decline_rez");
      const second = play(later, follow);
      expect(second.corp.credits).toBe(cash - 5 - (full ? 5 : 0));
      verifyReplay(root, second);
      if (full && bot === "Maestro") {
        nextTurn = play(second, read(second, "runner", "continue_run"));
        expect(nextTurn.run).toBeUndefined();
      }
    }
    releaseAiMatchRuntime(root.matchId);
    try {
      let next = passRunnerAndDraw(nextTurn);
      for (let i = 0; i < 4; i++) {
        const step = diagnose(next, "Maestro", corp, true, true);
        expect(step.summary.choice).toBe(
          read(next, "corp", i === 3 ? "score_agenda" : "advance_card", agenda)
            .actionId,
        );
        next = step.state;
      }
      expect(next.corp.scoreArea).toContain(agenda);
      expect(next.corp.credits).toBe(cash - 8 - (full ? 5 : 0));
      verifyReplay(root, next);
    } finally {
      releaseAiMatchRuntime(root.matchId);
    }
  },
);

it.each([12, 13])(
  "keeps the unpaid stop behind an active but breakable wall at %i credits",
  (cash) => {
    const root = installed(cash, true);
    RealEngineFixtureBuilder.forState(root).withRezzedCorpIceOnServer(
      "r1",
      449,
    );
    const corridor = root.corp.hq.find(
      (i) => root.cardInstances[i]!.definitionId === 451,
    )!;
    const placed = play(
      root,
      read(root, "corp", "install_card", corridor, "r1"),
    );
    const hq = attack(placed, "hq");
    const protection = corpServerProtectionClaims(
      buildAiDecisionInput(hq, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: corp,
      }),
    );
    expect(protection.stoppedWithoutRez).not.toContain("r1");
    expect(protection.claims.find((p) => p.serverId === "r1")).toMatchObject({
      credits: 4,
      iceIds: [corridor],
    });
    for (const bot of ["Maestro", "Oldboy"] as const) {
      releaseAiMatchRuntime(root.matchId);
      const answer = chooseRunDefense(hq, bot);
      expect(answer.type).toBe(cash === 12 ? "decline_rez" : "rez_ice");
      verifyReplay(root, play(hq, answer));
    }
    releaseAiMatchRuntime(root.matchId);
  },
);

it("reuses neither a hidden draw nor an unbound score claim to free the HQ payment", () => {
  const root = installed(12, true);
  const first = siteComparison(root);
  const twin = structuredClone(root);
  const rd = twin.corp.rd;
  const other = rd.findIndex(
    (i) =>
      twin.cardInstances[i]!.definitionId !==
      twin.cardInstances[rd[0]!]!.definitionId,
  );
  expect(other).toBeGreaterThan(0);
  [rd[other], rd[0]] = [rd[0]!, rd[other]!];
  expect(validateGameState(twin).ok).toBe(true);
  const second = siteComparison(twin, true);
  expect(second.summary.choice).toBe(first.summary.choice);
  expect(second.site("r1").after.defenseBudget).toEqual(
    first.site("r1").after.defenseBudget,
  );

  const state = first.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
  });
  const window = createCorpTurnForecast(state, true).wait();
  if (!window.complete) throw Error(window.reason);
  const measure = compareFundedDefense(0.5);
  const paid = measure(input, window);
  expect(paid.comparison?.alternatives[0]!.scoreReserve).toEqual({
    server: "r1",
    credits: 3,
  });
  expect(forecastScoreWindows(input, window, 9)?.[0]).toMatchObject({
    jointRez: 9,
    free: 2,
    kind: "second",
    access: 0,
  });
  const stale = structuredClone(window);
  const site = stale.projectedView.servers.find((s) => s.id === "r1")!;
  const card = visibleInstalledRoot(site).find((c) => c.type === "agenda")!;
  const quote = card.scoreContinuationQuote;
  if (!quote?.complete) throw Error("missing_score_claim");
  quote.expiresAtStateVersion--;
  const unbound = measure(input, stale);
  expect(unbound.comparison?.restricted).toBe(false);
  expect(
    unbound.comparison?.alternatives.find((p) => p.rez === 4)?.competing,
  ).toBe(false);
  expect(unbound.risk).toMatchObject({
    knowledge: "known",
    jointRezCredits: 9,
  });
  expect(measure(input, window)).toEqual(paid);
});
