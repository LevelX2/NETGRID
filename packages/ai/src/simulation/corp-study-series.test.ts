import { beforeAll, describe, expect, it } from "vitest";
import { CURRENT_RULES_BASELINE, type AiDecisionInput } from "@netgrid/shared";
import {
  simulateAiGame,
  type CorpStudyBatch,
  type AiSimulationSummary,
  type CorpStudyRecord,
  type CorpStudyStart,
} from "../simulation";
import type {
  CorpAgendaComparison,
  CorpAgendaProbe,
} from "../plans/corp-agenda-probe";
import {
  classifyAgendaOpportunity,
  createCorpAgendaRecorder,
} from "./corp-agenda-recorder";
import {
  mergeCorpStudySeries,
  confirmCorpStudyGame,
  summarizeCorpStudy,
} from "./corp-study-series";
import { standardSnapshot } from "./rd-express.test-support";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";

function studySnapshot(id: string) {
  const deck = standardSnapshot(id);
  const profile = classicFormatProfile("unlimited");
  if (!profile.version) throw Error("missing_control_profile_revision");
  return createDeckSnapshot(
    {
      ...deck,
      deckId: deck.sourceDeckId,
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    {
      snapshotId: "study-" + id,
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}

function comparison(): CorpAgendaComparison {
  const path = (id: string) => ({
    actionId: id,
    planId: id,
    lineId: id,
    heads: [{ candidateId: id, stepId: id, invocation: id }],
    credits: 1,
    clicks: 1,
    bound: true,
    affordable: true,
    dominated: false,
  });
  return {
    agenda: "a",
    fort: "r1",
    project: "a-r1",
    phase: "install_agenda",
    prerequisite: "ready",
    randomizationEligible: false,
    install: path("now"),
    protection: { ...path("protect"), needId: "ice" },
    competition: "winner_install",
  };
}
const chosen = {
  kind: "plan",
  continuation: false,
  candidateId: "now",
  stepId: "now",
  planId: "now",
  routeKey: "route",
  actionId: "now",
  stateVersion: 1,
} as const;

describe("Corp agenda opportunities", () => {
  it("requires different legal funded owners, hard eligibility and an executed winner", () => {
    const row = comparison();
    const verdict = (changes: Partial<CorpAgendaComparison> = {}) =>
      classifyAgendaOpportunity({ ...row, ...changes }, chosen, false, false);
    expect(verdict()).toEqual({ stage: "E", reason: "soft_comparison" });
    expect(verdict({ competition: "winner_protection" }).stage).toBe("D");
    expect(verdict({ competition: "equal_priority" }).stage).toBe("D");
    expect(verdict({ competition: "priorities" }).stage).toBe("C");
    expect(
      verdict({ install: { ...row.install!, dominated: true } }).reason,
    ).toBe("agenda_dominance");
    expect(
      verdict({ protection: { ...row.protection!, affordable: false } }).stage,
    ).toBe("B");
    expect(
      verdict({ protection: { ...row.protection!, bound: false } }).reason,
    ).toBe("missing_owner_or_action");
    expect(
      verdict({ protection: { ...row.protection!, actionId: "now" } }).reason,
    ).toBe("same_action");
    expect(verdict({ randomizationEligible: true }).reason).toBe(
      "randomized_family_binding",
    );
    expect(classifyAgendaOpportunity(row, chosen, false, true).reason).toBe(
      "engine_selection",
    );
    expect(classifyAgendaOpportunity(row, chosen, true, false).reason).toBe(
      "retained_live_head",
    );
    expect(
      classifyAgendaOpportunity(
        row,
        { ...chosen, continuation: true },
        false,
        false,
      ).reason,
    ).toBe("commitment");
    const noInstall = comparison();
    delete noInstall.install;
    expect(
      classifyAgendaOpportunity(noInstall, chosen, false, false).stage,
    ).toBe("A");
  });
});

describe("Corp series evidence", () => {
  let batch: CorpStudyBatch;
  let summary: AiSimulationSummary;
  let start: CorpStudyStart;
  let first: AiDecisionInput;
  let record: CorpStudyRecord;
  beforeAll(() => {
    const corp = studySnapshot("standard_corp_trq16_a6_1"),
      runner = studySnapshot("standard_runner_trq07_a5_1");
    const seed = "corp-technical-study-13";
    const options = {
      matchId: "phase1-control",
      seed,
      simulationRngSeed: seed + ":rng",
      maxActions: 8,
      rulesFormatId: "unlimited",
      deckSnapshots: { corp, runner },
      corpDifficulty: "hard",
      runnerDifficulty: "hard",
    } as const;
    const control = simulateAiGame(options);
    const captures: CorpStudyBatch[] = [];
    summary = simulateAiGame({
      ...options,
      corpStudyCapture: (b) => captures.push(b),
      testOnlyDecisionCheckpointCapture: {
        actionIndices: Array.from({ length: 8 }, (_, i) => i),
        capture({ input }) {
          if (
            !first &&
            input.side === "corp" &&
            input.playerView.timingPoint === "corp_action.main"
          )
            first = input;
        },
      },
    });
    expect(summary.errors).toEqual([]);
    expect(summary.actionSequence).toEqual(control.actionSequence);
    expect(summary.finalStateHash).toBe(control.finalStateHash);
    expect(summary).not.toHaveProperty("agendaWindows");
    expect(captures).toHaveLength(1);
    batch = captures[0]!;
    if (!corp.publicMetadata.formatProfileVersion)
      throw Error("missing_control_format");
    start = {
      matchId: options.matchId,
      seed,
      simulationRngSeed: options.simulationRngSeed,
      corpDeckHash: corp.deckHash,
      runnerDeckHash: runner.deckHash,
      formatRevision: corp.publicMetadata.formatProfileVersion,
      formatId: options.rulesFormatId,
      corpDifficulty: "hard",
      runnerDifficulty: "hard",
      corpProfileId: "corp-ai-v0.9-hard",
      runnerProfileId: "runner-ai-v0.9-hard",
      referenceCommit: "a".repeat(40),
      measurementCommit: "b".repeat(40),
      rulesRevision: CURRENT_RULES_BASELINE.rulesVersion,
      agendaPointsToWin: 7,
      maxActions: 8,
    };
    record = confirmCorpStudyGame(start, batch, summary);
  }, 90000);

  it("includes later confirmed Corp decisions and rejects incomplete or corrupted series", () => {
    const report = mergeCorpStudySeries([start], [record]);
    const expectedMainWindows = summary.actionSequence.filter(
      (action) =>
        action.side === "corp" &&
        action.timingPoint === "corp_action.main" &&
        action.actionType !== "resolve_choice",
    ).length;
    const expectedPositions = batch.positions.length;
    expect(expectedMainWindows).toBeGreaterThan(expectedPositions);
    expect(report.games[0]).toMatchObject({
      mainWindows: expectedMainWindows,
      positions: expectedPositions,
    });
    expect(report.labeledPositions).toBe(0);
    expect(report.completed).toBe(0);
    expect(report.games[0]!.groups.estimates!.values).toBe(
      report.games[0]!.featureRows * 4,
    );
    expect(report.games[0]!.groups.estimates!.unknown).toBeGreaterThan(0);
    expect(() => mergeCorpStudySeries([start], [])).toThrow(
      "incomplete_series",
    );
    expect(() =>
      mergeCorpStudySeries([start, start], [record, record]),
    ).toThrow("duplicate_matchId");
    expect(() =>
      mergeCorpStudySeries(
        [{ ...start, measurementCommit: "c".repeat(40) }],
        [record],
      ),
    ).toThrow("manifest_mismatch");
    const bad = structuredClone(record);
    const second = structuredClone(record);
    second.start.matchId = second.batch.matchId = "second-control";
    second.start.seed =
      second.batch.source.seed =
      second.result.seed =
        "second-seed";
    second.start.simulationRngSeed = second.batch.source.simulationRngSeed =
      "second-rng";
    const scope = [start, second.start];
    expect(
      mergeCorpStudySeries(scope, [second, record]).games.map((g) => g.matchId),
    ).toEqual(scope.map((s) => s.matchId));
    expect(() => mergeCorpStudySeries(scope, [record, record])).toThrow(
      "duplicate_record",
    );
    second.start.measurementCommit = "f".repeat(40);
    expect(() => mergeCorpStudySeries(scope, [record, second])).toThrow(
      "mixed_measurementCommit",
    );
    bad.batch.source.corpDeckHash = "invalid";
    expect(() => mergeCorpStudySeries([start], [bad])).toThrow(
      "source_corpDeckHash",
    );
    const mislabeled = structuredClone(record);
    mislabeled.batch.corpWin = 1;
    expect(() => mergeCorpStudySeries([start], [mislabeled])).toThrow(
      "invalid_label",
    );
    const orphan = structuredClone(batch);
    orphan.agendaWindows[0]!.stateHashAfter = "wrong";
    expect(() => confirmCorpStudyGame(start, orphan, summary)).toThrow(
      "unconfirmed_window",
    );
    const incomplete = structuredClone(batch);
    incomplete.agendaWindows.pop();
    expect(() => confirmCorpStudyGame(start, incomplete, summary)).toThrow(
      "incomplete_windows",
    );
    const missing = structuredClone(record);
    missing.batch.positions = [];
    expect(() => mergeCorpStudySeries([start], [missing])).toThrow(
      "first_window",
    );
    const wrong = structuredClone(record);
    Object.assign(wrong.batch.positions[0]!.features, { corpCredits: NaN });
    expect(() => mergeCorpStudySeries([start], [wrong])).toThrow(
      "invalid_feature",
    );
  });
  it("deduplicates variants and continuations, permits a replan and separates issues from fort counts", () => {
    const tracker = createCorpAgendaRecorder();
    const action = first.legalActions[0]!;
    const sequence: AiSimulationSummary["actionSequence"] = [];
    for (let i = 0; i < 4; i++) {
      const input = structuredClone(first);
      input.actionNumber = i;
      const stateVersion = input.playerView.stateVersion + i;
      input.playerView.stateVersion = stateVersion;
      const measurement = tracker.before(input)!;
      const resolution: CorpAgendaProbe["resolution"] = {
        ...chosen,
        stateVersion,
        continuation: i === 2,
        ...(i === 3 ? { replan: "urgent_interrupt" } : {}),
      };
      Object.assign(measurement.probe, {
        projects: [comparison(), comparison(), { ...comparison(), fort: "r2" }],
        unnamed: 0,
        retained: false,
        resolution,
      });
      measurement.applied(
        { ...action, actionId: "now", expiresAtStateVersion: stateVersion },
        "direct",
        stateVersion,
        "hash",
      );
      sequence.push({
        ...summary.actionSequence[first.actionNumber]!,
        actionType: action.type,
        stateVersionBefore: stateVersion,
      });
    }
    const observed = tracker.finish(
      { ...summary, actionSequence: sequence },
      batch,
      batch.source,
    );
    const metrics = summarizeCorpStudy(observed);
    expect(metrics.continued).toBe(1);
    expect(metrics.byFort).toEqual({ A: 4, B: 4, C: 4, D: 4, E: 4 });
    expect(metrics.byAgenda.E).toBe(1);
    expect(observed.agendaWindows.map((w) => w.opportunities.length)).toEqual([
      2, 0, 0, 2,
    ]);
  });
});
