import { expect, it } from "vitest";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { developmentStart } from "./corp-competition.test-support";
import { explainScoreRoutes } from "./corp-score-routes";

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

it.each([false, true])(
  "preserves two origins of one install through the actual reduction (Maestro %s)",
  (maestro) => {
    const batch = fastAdvance(maestro);
    const windows = explainCorpDecisions(batch);
    const install = windows.find((w) => w.index === 28)!;
    const rows = install.proposals.filter(
      (p) =>
        p.binding.actionId === install.execution.action &&
        p.stage === "score_discovery",
    );
    expect(rows.map((p) => p.scoreOrigin)).toEqual([1, 3]);
    const [regular, closeout] = rows.map((p) => install.score[p.scoreOrigin!]!);
    expect(regular).toMatchObject({
      project: closeout!.project,
      fort: "r1",
      agenda: closeout!.agenda,
      feasible: false,
      disposition: "corp_score_protection_required",
      scoreCredits: 3,
      advanceClicks: 3,
      selection: { cut: "same_project", via: [3] },
    });
    expect(closeout).toMatchObject({
      feasible: true,
      closeout: true,
      sameTurn: { clicks: 2, credits: 10 },
      selection: { cut: null, via: [3] },
    });
    expect(install.score.map((p) => p.selection.via)).toEqual([
      [],
      [3],
      [],
      [3],
    ]);
    const domain = batch.windows.find((w) => w.index === 28)!.domain!;
    expect(domain.reconciled[regular!.selection.reconciled!]).toMatchObject({
      project: closeout!.project,
      actions: [install.execution.action],
      sameTurn: closeout!.sameTurn,
    });
    expect(
      windows.find((w) => w.index === 29)!.score.map((p) => p.selection.via),
    ).toEqual([[2], [2], [2]]);
    expect(
      windows.find((w) => w.index === 31)!.score.map((p) => p.selection.via),
    ).toEqual([[0], [0], [0]]);

    const byIndex = (index: number) => windows.find((w) => w.index === index)!;
    const played = (index: number) =>
      byIndex(index).candidates.filter((h) => h.score?.executed);
    const card = (index: number, action: string) =>
      byIndex(index).observation.legal.find((a) => a.action === action)?.card;
    const waiting = byIndex(5);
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
    expect(extra).toHaveLength(maestro ? 1 : 0);
    if (maestro) {
      expect(extra[0]).toMatchObject({
        root: setup[0]!.root,
        beforeScoreTrial: {
          feasible: false,
          disposition: "corp_last_click_score_install_deferred",
        },
        score: { origins: [1], support: false, executed: false },
      });
      expect(card(5, extra[0]!.action)).toBe("Corporate Downsizing");
      expect(waiting.decision).toMatchObject({
        evaluated: false,
        competition: { reason: "other_effect" },
      });
    }
    const root = played(28)[0]!.root;
    for (const [index, origin, command, name] of [
      [28, 3, "install_card", "Corporate Downsizing"],
      [29, 2, "play_operation", "Management Shake-Up"],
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

    const fork = byIndex(59);
    const decision = fork.decision!;
    const reference = decision.options[decision.reference]!;
    expect(card(59, reference.binding.action)).toBe("Accounts Receivable");
    if (maestro) {
      expect(decision).toMatchObject({
        evaluated: true,
        competition: {
          reason: "change",
          execution: {
            expectedSteps: 2,
            confirmedSteps: 2,
            status: "confirmed",
          },
        },
      });
      expect([fork, byIndex(60)].map((w) => w.execution.command)).toEqual([
        "gain_credit",
        "gain_credit",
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
    const source = frame.domain!.discovered[1]!.selection;
    source.via = [1];
    expect(() => explainCorpDecisions(corrupt)).toThrow("score_selection");
    source.via = [3];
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
