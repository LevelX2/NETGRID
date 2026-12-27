import { expect, it } from "vitest";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { developmentStart } from "./corp-competition.test-support";
import { explainAgendaGaps, explainScoreRoutes } from "./corp-score-routes";
import {
  explainAgendaExposure,
  verifyAgendaOrigins,
} from "./corp-agenda-exposure";

function fastAdvance(maestro: boolean) {
  const seed = "meister-observation-fast-20261226-01";
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    seed,
    matchId: "meister-dev-A0-2",
    simulationRngSeed: seed + "-rng",
    replayPolicy: "always",
    maxActions: 62,
    agendaPointsToWin: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_universal_fast_advance"),
      runner: standardSnapshot("standard_runner_bit_denial_lock"),
    },
    corpDecisionDetails: true,
    corpStrategyCapture: (batch) => batches.push(batch),
    ...(maestro ? { corpOrderTrial: maestroPlanCompetition } : {}),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(batches).toHaveLength(1);
  return batches[0]!;
}

function checkAgendaWindows(batch: CorpStrategyBatch) {
  const at = (index: number) => batch.windows.find((w) => w.index === index)!;
  const start = at(3).observation!;
  expect(start.hand).toMatchObject({ size: 6, limit: 5, requiredDiscards: 1 });
  const stale = structuredClone(batch);
  stale.windows.find((w) => w.index === 3)!.observation!.hand!.version++;
  expect(() => explainCorpDecisions(stale)).toThrow(
    "missing_or_stale_observation",
  );
  expect(start.windowPairs).toHaveLength(2);
  for (const pair of start.windowPairs) {
    expect(pair.wait).toMatchObject({
      knowledge: "unknown",
      reason: "wait_window:pending_resolution",
    });
    expect(pair.wait).not.toHaveProperty("maximum");
    expect(pair.install.knowledge).toBe("known");
  }
  const original = at(5).observation!;
  expect(explainAgendaExposure(original)).toMatchObject({
    actions: 2,
    identifiedPoints: 3,
    open: false,
  });
  const asset = original.legal.find(
    (a) => a.card === "Vapor Ops" && a.type === "install_card",
  )!;
  expect(original.windowChecks.map((c) => c.origins)).toEqual([[0], [1]]);
  for (const [i, check] of original.windowChecks.entries()) {
    expect(check).toMatchObject({
      pair: i,
      version: original.version,
      site: "new_remote",
      projectedSite: "r1",
      purpose: "score",
      source: at(5).domain!.discovered[i]!.agenda,
    });
  }
  function reject(change: (o: typeof original) => void) {
    const o = structuredClone(original);
    change(o);
    expect(() => explainAgendaExposure(o)).toThrow("agenda_window_binding");
  }
  reject(({ windowPairs: [a, b] }) => {
    [a!.action, b!.action] = [b!.action, a!.action];
  });
  reject(({ windowPairs: [a, b] }) => {
    [a!.install, b!.install] = [b!.install, a!.install];
  });
  reject((o) => {
    o.windowPairs[0]!.action = asset.action;
  });
  reject((o) => {
    o.windowPairs[0]!.version--;
  });
  reject((o) => {
    o.windowPairs[0]!.install.purpose = "funded_development";
  });
  reject((o) => {
    o.windowPairs[0]!.install.site = "r2";
  });
  reject((o) => {
    o.windowPairs[0]!.reserve++;
  });
  reject((o) => {
    o.windowPairs[0]!.project = o.windowPairs[1]!.project;
  });
  reject((o) => {
    o.windowChecks[0]!.site = "r1";
  });
  reject((o) => {
    o.windowChecks[0]!.origins = [];
  });
  const pending = structuredClone(start);
  pending.windowPairs[0]!.wait.version++;
  expect(() => explainAgendaExposure(pending)).toThrow("agenda_window_binding");
  const incomplete = structuredClone(original);
  incomplete.windowChecks.pop();
  incomplete.windowPairs.pop();
  expect(() => explainAgendaExposure(incomplete)).toThrow(
    "agenda_window_origin",
  );
  reject((o) => {
    o.windowChecks.pop();
  });
  reject((o) => {
    o.windowPairs.pop();
  });

  // Even the very same agenda, project, fort and action can have two
  // origins. Only the direct project used this comparison.
  const frame = structuredClone(at(28));
  const check = frame.observation!.windowChecks.find((c) => c.site === "r1")!;
  expect(check.origins).toEqual([1]);
  check.origins = [3];
  expect(() => explainAgendaExposure(frame.observation!)).toThrow(
    "agenda_window_origin",
  );
  check.origins = [0];
  expect(() =>
    verifyAgendaOrigins(
      frame.observation!,
      frame.domain!.discovered,
      frame.domain!.reconciled,
    ),
  ).toThrow("agenda_window_origin");
}

it.each([false, true])(
  "preserves two origins of one install through the actual reduction (Maestro %s)",
  (maestro) => {
    const batch = fastAdvance(maestro);
    checkAgendaWindows(batch);
    const windows = explainCorpDecisions(batch);
    const install = windows.find((w) => w.index === 28)!;
    expect(install.priorities.filter((p) => p.executed)).toMatchObject([
      {
        priority: "P3",
        action: install.execution.action,
        executed: true,
        cause: { category: "urgency", reason: "closeout", fort: "r1" },
      },
    ]);
    const rows = install.proposals.filter(
      (p) =>
        p.binding.actionId === install.execution.action &&
        p.stage === "score_discovery",
    );
    expect(rows).toHaveLength(2);
    const direct = rows[0]!.scoreOrigin!;
    const winning = rows[1]!.scoreOrigin!;
    expect(direct).not.toBe(winning);
    expect(install.observation.windowChecks.find(
      (c) => c.action === install.execution.action,
    )?.origins).toEqual([direct]);
    const [regular, closeout] = rows.map((p) => install.score[p.scoreOrigin!]!);
    expect(regular).toMatchObject({
      project: closeout!.project,
      fort: "r1",
      agenda: closeout!.agenda,
      feasible: false,
      disposition: "corp_score_protection_required",
      scoreCredits: 3,
      advanceClicks: 3,
      selection: { cut: "same_project", via: [winning] },
    });
    expect(closeout).toMatchObject({
      feasible: true,
      closeout: true,
      sameTurn: { clicks: 2, credits: 10 },
      selection: { cut: null, via: [winning] },
    });
    // Both HQ agendas may now have an immediate scoring line. A second
    // project at this fort must never supply the selected card's origin.
    expect(install.priorities).toHaveLength(maestro ? 2 : 1);
    for (const project of install.score) {
      if (project.fort === "new_remote") {
        expect(project.selection.via).toEqual([]);
        continue;
      }
      const owner = install.score.findIndex(
        (p) => p.project === project.project && p.closeout,
      );
      expect(owner).toBeGreaterThanOrEqual(0);
      expect(project.selection.via).toEqual([owner]);
      expect(owner === winning).toBe(project.agenda === closeout!.agenda);
    }
    const domain = batch.windows.find((w) => w.index === 28)!.domain!;
    expect(domain.reconciled[regular!.selection.reconciled!]).toMatchObject({
      project: closeout!.project,
      actions: [install.execution.action],
      sameTurn: closeout!.sameTurn,
    });
    const followUp = windows.find((w) => w.index === 29)!.score;
    const operation = followUp.findIndex(
      (p) => p.agenda === closeout!.agenda && p.closeout,
    );
    expect(operation).toBeGreaterThanOrEqual(0);
    expect(
      followUp
        .filter((p) => p.agenda === closeout!.agenda)
        .map((p) => p.selection.via),
    ).toEqual([[operation], [operation], [operation]]);
    expect(
      windows.find((w) => w.index === 31)!.score.map((p) => p.selection.via),
    ).toEqual([[0], [0], [0]]);

    const byIndex = (index: number) => windows.find((w) => w.index === index)!;
    const played = (index: number) =>
      byIndex(index).candidates.filter((h) => h.score?.executed);
    const card = (index: number, action: string) =>
      byIndex(index).observation.legal.find((a) => a.action === action)?.card;
    const first = byIndex(3);
    expect(
      first.observation.legal.find((a) => a.action === first.execution.action),
    ).toMatchObject({
      type: "install_card",
      site: "hq",
      card: "Snowbank",
    });
    expect(first.score.map((p) => p.fort)).toEqual([
      "new_remote",
      "new_remote",
    ]);
    const waiting = byIndex(5);
    const end = byIndex(6);
    expect(waiting.agendaGaps).toEqual([]);
    expect(end.clicks).toBe(0);
    expect(end.observation.legal.map((a) => a.type).sort()).toEqual([
      "end_turn",
      "rez_card",
    ]);
    expect(end.observation.hqAgendas).toEqual(waiting.observation.hqAgendas);
    expect(end.agendaGaps).toEqual(
      waiting.observation.hqAgendas.map((card) => ({
        ...card,
        category: "impossible",
        reason: "no_click",
        action: null,
      })),
    );
    expect(end.agendaGaps).toHaveLength(2);
    expect(end.agendaExposure).toBeNull();

    const unobserved = structuredClone(
      batch.windows.find((w) => w.index === 5)!,
    );
    unobserved.domain!.discovered = [];
    const missed = explainAgendaGaps(unobserved, unobserved.observation!);
    expect(missed).toHaveLength(2);
    expect(
      missed.every(
        (g) => g.category === "unknown" && g.reason === "no_project",
      ),
    ).toBe(true);
    unobserved.observation!.hqAgendas.pop();
    expect(() =>
      explainAgendaGaps(unobserved, unobserved.observation!),
    ).toThrow("agenda_hand_binding");
    const setup = played(5);
    expect(setup).toHaveLength(1);
    expect(setup[0]).toMatchObject({
      executor: "corp.hand_and_agenda_management",
      beneficiary: "corp.score_agenda",
      need: expect.any(String),
      score: { support: true, additional: false, origins: [1] },
    });
    expect(card(5, setup[0]!.action)).toBe("Vapor Ops");
    const extra = waiting.candidates.filter((h) => h.score?.additional);
    expect(extra).toHaveLength(maestro ? 2 : 0);
    if (maestro) {
      expect(extra.map((h) => h.score!.origins).sort()).toEqual([[0], [1]]);
      const supported = extra.find((h) => h.root === setup[0]!.root)!;
      expect(supported).toMatchObject({
        root: setup[0]!.root,
        beforeScoreTrial: {
          feasible: false,
          disposition: "corp_last_click_score_install_deferred",
        },
        score: { origins: [1], support: false, executed: false },
      });
      expect(card(5, supported.action)).toBe("Corporate Downsizing");
      expect(waiting.decision).toMatchObject({
        evaluated: false,
        competition: { reason: "other_effect" },
      });
    }
    const root = played(28)[0]!.root;
    for (const [index, origin, command, name] of [
      [28, winning, "install_card", "Corporate Downsizing"],
      [29, operation, "play_operation", "Management Shake-Up"],
      [31, 0, "score_agenda", null],
    ] as const) {
      const evidence = played(index);
      expect(evidence).toHaveLength(1);
      const head = evidence[0]!;
      expect(head).toMatchObject({
        root,
        plan: root,
        executor: "corp.score_agenda",
        score: { origins: [origin], support: false, additional: false },
      });
      if (command === "score_agenda") {
        // The score command references the installed instance, not a hand title.
        expect(
          byIndex(index).observation.legal.find((a) => a.action === head.action)
            ?.source,
        ).toBe(closeout!.agenda);
      } else {
        expect(card(index, head.action)).toBe(name);
      }
      expect(byIndex(index).execution).toMatchObject({
        command,
        action: head.action,
        resolution: {
          candidateId: head.candidate,
          planId: head.plan,
          stepId: expect.any(String),
          routeKey: expect.any(String),
          stateVersion: byIndex(index).version,
        },
      });
    }

    // Maestro switches away from Accounts Receivable in the opening.
    // The standard game reaches the later income choice at 59.
    const fork = byIndex(maestro ? 4 : 59);
    const decision = fork.decision!;
    const reference = decision.options[decision.reference]!;
    expect(card(fork.index, reference.binding.action)).toBe("Accounts Receivable");
    if (maestro) {
      expect(decision).toMatchObject({
        evaluated: true,
        competition: {
          reason: "change",
          execution: {
            expectedSteps: 2,
            confirmedSteps: 1,
            status: "replanned",
          },
        },
      });
      expect([fork, waiting].map((w) => w.execution.command)).toEqual([
        "gain_credit",
        "install_card",
      ]);
    } else {
      expect(fork.execution.action).toBe(reference.binding.action);
    }

    // Submitted candidates can have no option after merging.
    const i = batch.windows.findIndex((w) => w.index === 5);
    const routes = explainScoreRoutes(
      batch.windows[i]!,
      batch.study.agendaWindows[i]!,
    );
    expect(routes.link(setup[0]!, undefined)?.support).toBe(true);
    expect(() =>
      routes.link({ ...setup[0]!, need: "unrelated" }, undefined),
    ).toThrow("score_parent");

    const corrupt = structuredClone(batch);
    const frame = corrupt.windows.find((w) => w.index === 28)!;
    const source = frame.domain!.discovered[direct]!.selection;
    source.via = [direct];
    expect(() => explainCorpDecisions(corrupt)).toThrow("score_selection");
    source.via = [winning];
    if (maestro) {
      const offer = corrupt.windows
        .find((w) => w.index === 5)!
        .domain!.search.strategicChoice!.bindings.find(
          (b) => b.additionalScore,
        )!;
      delete offer.additionalScore;
      expect(() => explainCorpDecisions(corrupt)).toThrow("score_parent");
      offer.additionalScore = true;
    }
    const original = frame.observation!.heads.find((h) => h.root === root)!;
    original.root = setup[0]!.root;
    expect(() => explainCorpDecisions(corrupt)).toThrow("score_parent");
    original.root = root;
    frame.observation!.heads.push({ ...original });
    expect(() => explainCorpDecisions(corrupt)).toThrow("score_execution");
  },
);

it("retains the initial refusal when a contested install actually wins", () => {
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...developmentStart(),
    maxActions: 7,
    corpOrderTrial: {
      mode: "plan_competition",
      developmentDiscount: 0.5,
      hqHold: true,
      contestedInstall: true,
    },
    corpDecisionDetails: true,
    corpStrategyCapture: (b) => batches.push(b),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  const win = explainCorpDecisions(batches[0]!).find((w) => w.index === 5)!;
  const played = win.candidates.filter((h) => h.score?.executed);
  expect(played).toHaveLength(1);
  const chosen = played[0]!;
  expect(chosen).toMatchObject({
    stage: "additional",
    action: win.execution.action,
    beforeScoreTrial: { feasible: false, project: chosen.score!.project },
    score: { support: false, additional: true, origins: [1] },
  });
  expect(win.scoreRoutes[chosen.score!.route!]).toMatchObject({
    feasible: true,
    disposition: "corp_contested_install_trial",
  });
});
