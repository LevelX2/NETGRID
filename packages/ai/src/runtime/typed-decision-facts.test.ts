import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { CorpScoreProjectSignal } from "../plans/corp-score-contracts";
import { describe, expect, it } from "vitest";
import {
  aiInput,
  legalAction,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import type { RunnerAccessFacts } from "../access/runner-access-facts";

import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { reservedAccessTrashCredits } from "../runner/run-window/run-window-access";
import { uniqueScoreProjects } from "../corp/score/score-project-reduction";
import { trackScoreOrigins } from "../corp/score/score-project-origins";
import { corpScoreProjectNeedsProtectionMaturity } from "../corp/score/score-protection-needs";
import { accessCommitmentForEvaluation } from "../run-analysis/runner-plan-run-route-facts";

function remoteRun() {
  const action = legalAction(
    "run-remote",
    "runner",
    "start_run",
    "Run",
    { credits: 0, clicks: 1 },
    { payload: { serverId: "r1" } },
  );
  const input = aiInput("runner", [action]);
  input.playerView.own.credits = 15;
  input.playerView.own.stackOrRdCount = 20;
  input.playerView.opponent.deckCount = 20;
  input.playerView.servers = [
    server(
      "r1",
      [],
      [
        visibleCard("known-root", "corp", "upgrade", {
          definitionId: 570,
          title: "Dr. Dreff",
          rezzed: true,
          trashCost: 3,
        }),
      ],
    ),
  ];
  const [evaluation] = evaluateRunnerRunTargets({ input });
  if (!evaluation) throw new Error("Expected current remote run evaluation");
  return { input, evaluation };
}

describe("typed Runner access facts", () => {
  it("carries the producer's target and general-credit budget through run evaluation regardless of evidence text", () => {
    const { input, evaluation } = remoteRun();
    expect(evaluation).toMatchObject({
      actionId: "run-remote",
      accessPayoff: "trash_affordable",
      accessFacts: {
        knownTargetDefinitionIds: [570],
        trashBudget: 3,
      },
    });
    const expected = accessCommitmentForEvaluation(input, evaluation);
    for (const evidence of [
      [],
      ["translated explanation"],
      [
        "hq_known_trash_definition:wrong-target",
        "known_remote_root_general_trash_cost:999",
        "known_remote_root_trash_cost:0",
        "central_memory_payoff:unknown",
      ],
    ]) {
      expect(
        accessCommitmentForEvaluation(input, { ...evaluation, evidence }),
      ).toEqual(expected);
    }
    expect(expected).toMatchObject({ intendedAction: "trash", trashBudget: 3 });
    expect(input.legalActions[0]?.actionId).toBe(evaluation.actionId);
  });

  it("distinguishes a certified zero budget, unknown costs and no trash objective", () => {
    const { input, evaluation } = remoteRun();
    const free = accessCommitmentForEvaluation(input, {
      ...evaluation,
      accessFacts: { ...evaluation.accessFacts, trashBudget: 0 },
    });
    expect(free).toMatchObject({ intendedAction: "trash", trashBudget: 0 });
    for (const trashBudget of ["unknown", "not_applicable"] as const) {
      const commitment = accessCommitmentForEvaluation(input, {
        ...evaluation,
        accessPayoff: "unknown",
        accessFacts: { knownTargetDefinitionIds: [], trashBudget },
      });
      expect(commitment.trashBudget).toBe(trashBudget);
      expect(commitment.intendedAction).toBe("access");
      expect(reservedAccessTrashCredits(input, commitment)).toBe(0);
      expect(() =>
        reservedAccessTrashCredits(input, {
          ...commitment,
          intendedAction: "trash",
        }),
      ).toThrow(PlanResolutionFailure);
    }
  });

  it.each([
    undefined,
    { knownTargetDefinitionIds: [], trashBudget: 3 },
    {
      knownTargetDefinitionIds: [syntheticCardDefinitionId("target")],
      trashBudget: "unknown",
    },
    {
      knownTargetDefinitionIds: [syntheticCardDefinitionId("target")],
      trashBudget: -1,
    },
    {
      knownTargetDefinitionIds: [syntheticCardDefinitionId("target")],
      trashBudget: Number.NaN,
    },
  ])(
    "rejects missing or invalid trash facts even if evidence claims a valid budget: %j",
    (facts) => {
      const { input, evaluation } = remoteRun();
      expect(() =>
        accessCommitmentForEvaluation(input, {
          ...evaluation,
          accessFacts: facts as RunnerAccessFacts,
          evidence: [
            "hq_known_trash_definition:target",
            "hq_known_trash_cost:3",
          ],
        }),
      ).toThrow(PlanResolutionFailure);
      try {
        accessCommitmentForEvaluation(input, {
          ...evaluation,
          accessFacts: facts as RunnerAccessFacts,
        });
      } catch (error) {
        expect(error).toMatchObject({
          code: "missing_action_semantics",
          context: {
            owner: "plan_module",
            unresolvedActionIds: [evaluation.actionId],
            stateVersion: input.playerView.stateVersion,
          },
        });
      }
    },
  );
});

function project(
  overrides: Partial<CorpScoreProjectSignal> = {},
): CorpScoreProjectSignal {
  return {
    projectId: "agenda:agenda-1:r1",
    agendaInstanceId: "agenda-1",
    agendaPoints: 2,
    serverId: "r1",
    phase: "install_agenda",
    actionIds: ["install-agenda"],
    routeSemanticActionTypes: ["install.card"],
    sameTurnCloseout: false,
    terminalScore: false,
    feasible: false,
    evidenceCode: "explanation",
    ...overrides,
  };
}

describe("typed Corp protection and score proof", () => {
  it.each(["corp_score_horizon_unbounded"] as const)(
    "retains %s protection independently of text",
    (routeAssessment) => {
      expect(
        corpScoreProjectNeedsProtectionMaturity(
          project({ routeAssessment, evidenceCode: "" }),
        ),
      ).toBe(true);
      expect(
        corpScoreProjectNeedsProtectionMaturity(
          project({ routeAssessment, evidenceCode: "renamed" }),
        ),
      ).toBe(true);
      expect(
        corpScoreProjectNeedsProtectionMaturity(
          project({ evidenceCode: `${routeAssessment}:r1` }),
        ),
      ).toBe(false);
    },
  );

  it.each([false, true])(
    "prefers the exact conversion proof in either input order (%s)",
    (reverse) => {
      const direct = project({
        sameTurnCloseout: true,
        feasible: true,
        actionIds: ["direct"],
        evidenceCode: "corp_same_turn_score_conversion:forged",
      });
      const exact = project({
        sameTurnCloseout: true,
        feasible: true,
        actionIds: ["exact"],
        sameTurnConversionProof: "engine_quoted_path",
        evidenceCode: "renamed",
      });
      expect(
        uniqueScoreProjects(reverse ? [exact, direct] : [direct, exact]),
      ).toEqual([exact]);
      expect(
        uniqueScoreProjects([{ ...exact, sameTurnCloseout: false }, direct]),
      ).toEqual([direct]);
    },
  );

  it("does not carry a resident project across different sites or agendas", () => {
    const kept = project({ serverId: "new_remote", actionIds: ["new"] });
    const displaced = project({ serverId: "r1", actionIds: ["remote"] });
    const other = project({ serverId: "new_remote", agendaInstanceId: "other" });
    const sites = [kept, displaced, other];
    const recorder = trackScoreOrigins(sites, new Set(), sites);
    const reduced = uniqueScoreProjects(sites, recorder.merge);
    expect(reduced).toEqual([kept]);
    const rows = recorder.finish(sites, reduced, reduced, reduced);
    expect(rows.map((r) => r.selection)).toEqual([
      { cut: null, via: [0], reconciled: 0 },
      { cut: "same_project", via: [], reconciled: null },
      { cut: "same_project", via: [], reconciled: null },
    ]);
  });

  it("reports all contributors to a merged route only while it survives", () => {
    const a = project({ actionIds: ["a"] });
    const b = project({ actionIds: ["b"] });
    const c = project({ actionIds: ["c"] });
    const other = project({ projectId: "asset", serverId: "r2" });
    const alternative = project({ serverId: "new_remote" });
    const winner = project({ feasible: true, actionIds: ["a"] });
    for (const replace of [false, true]) {
      const sites = replace ? [a, b, c, winner] : [a, b, c];
      const proposed = [alternative, ...sites];
      const recorder = trackScoreOrigins(
        [other, ...proposed],
        new Set(["asset"]),
        proposed,
      );
      const reduced = uniqueScoreProjects(sites, recorder.merge);
      expect(reduced).toEqual(uniqueScoreProjects(sites));
      const rows = recorder.finish(sites, reduced, reduced, reduced);
      expect(rows[0]!.selection).toEqual({
        cut: "preserve_asset",
        via: [],
        reconciled: null,
      });
      expect(rows[1]!.selection).toEqual({
        cut: "prepared_install",
        via: [],
        reconciled: null,
      });
      for (const row of rows.slice(2))
        expect(row.selection.via).toEqual(replace ? [5] : [2, 3, 4]);
    }
  });

  it("merges equivalent action routes regardless of explanations, preserving target and proof boundaries", () => {
    const first = project({
      actionIds: ["a"],
      routeAssessment: "corp_funded_protected_score_install",
    });
    const second = {
      ...first,
      actionIds: ["b"],
      evidenceCode: "different explanation",
    };
    expect(uniqueScoreProjects([first, second])[0]?.actionIds).toEqual([
      "a",
      "b",
    ]);
    const incompatible = {
      ...second,
      advancementCounterChoiceBinding: {
        kind: "move_advancement" as const,
        sourceCardId: "source",
        targetCardId: "agenda-1",
        amount: 1,
      },
    };
    expect(uniqueScoreProjects([first, incompatible])[0]?.actionIds).toEqual([
      "a",
    ]);
    expect(
      uniqueScoreProjects([
        first,
        {
          ...second,
          projectId: "another-agenda",
          agendaInstanceId: "agenda-2",
        },
      ]),
    ).toHaveLength(2);
  });

  function withProtection() {
    return project({
      actionIds: ["a"],
      protectionNeed: {
        needId: "protect-agenda-1",
        parentProjectId: "agenda:agenda-1:r1",
        targetServerId: "r1",
        observedAtStateVersion: 1,
        objective: {
          kind: "funded_remote_access_risk",
          maximumRunnerAccessSuccessProbability: {
            numerator: 0,
            denominator: 1,
          },
          policySource: "score_owner",
        },
        scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
        baseline: {
          knowledge: "unknown",
          unknownReason: "missing_rez_cost_quote",
          availableCorpCredits: 5,
          availableCorpClicks: 3,
          availableCorpAgendaPoints: 0,
          totalScoreReserveCredits: 0,
          hardClickReserve: 0,
          fundedProtection: false,
          evidence: ["old explanation"],
        },
      },
    });
  }

  it("does not use nested protection evidence as a route compatibility key", () => {
    const first = withProtection();
    const second = structuredClone(first);
    second.actionIds = ["b"];
    second.evidenceCode = "translated explanation";
    second.protectionNeed = {
      ...second.protectionNeed!,
      baseline: { ...second.protectionNeed!.baseline, evidence: [] },
    };
    expect(uniqueScoreProjects([first, second])[0]?.actionIds).toEqual([
      "a",
      "b",
    ]);
  });

  it("keeps the source of the advance and of its added continuation reserve", () => {
    const advance = { ...withProtection(), phase: "advance_agenda" as const };
    const continuation = project({
      phase: "advance_agenda",
      continuationReserve: {
        agendaCardId: "agenda-1",
        serverId: "r1",
        requiredCreditsBeforeNextCorpTurn: 2,
        remainingAdvancementCounters: 2,
        nextCorpTurnGuaranteedFlexibleClicks: 3,
        certifiedCreditGainFromFreeClicks: 1,
      },
    });
    delete continuation.actionIds;
    const sites = [advance, continuation];
    const recorder = trackScoreOrigins(sites, new Set(), sites);
    const reduced = uniqueScoreProjects(sites, recorder.merge);
    expect(reduced).toEqual([
      { ...advance, continuationReserve: continuation.continuationReserve },
    ]);
    const origins = recorder.finish(sites, reduced, reduced, reduced);
    expect(origins.map((row) => row.selection.via)).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });
});

it("keeps the admitted head when a higher phase of its campaign is blocked", () => {
  const advance = {
    projectId: "agenda:target:r1",
    agendaPoints: 2,
    phase: "advance_agenda" as const,
    feasible: true,
    terminalScore: false,
    sameTurnCloseout: false,
    actionIds: ["advance"],
    evidenceCode: "current_advance",
  };
  const blockedScore = {
    ...advance,
    phase: "score_agenda" as const,
    feasible: false,
    sameTurnCloseout: true,
    actionIds: ["score"],
    evidenceCode: "mandatory_draw_unfunded",
  };
  expect(uniqueScoreProjects([advance, blockedScore])).toEqual([advance]);
  expect(uniqueScoreProjects([blockedScore, advance])).toEqual([advance]);
});

it("compares the full resource cost of equivalent admitted same-turn routes", () => {
  const advance = {
    projectId: "agenda:target:r1",
    agendaPoints: 2,
    phase: "advance_agenda" as const,
    feasible: true,
    terminalScore: false,
    sameTurnCloseout: true,
    sameTurnConversionProof: "engine_quoted_path" as const,
    sameTurnConversionResourceCost: { stateVersion: 7, credits: 1, clicks: 1 },
    actionIds: ["advance"],
    evidenceCode: "ordinary_advance",
  };
  const costlyConversion = {
    ...advance,
    phase: "convert_agenda" as const,
    sameTurnConversionResourceCost: { stateVersion: 7, credits: 3, clicks: 1 },
    actionIds: ["convert"],
    evidenceCode: "paid_conversion",
  };
  expect(uniqueScoreProjects([costlyConversion, advance])).toEqual([advance]);
  expect(uniqueScoreProjects([advance, costlyConversion])).toEqual([advance]);
});
