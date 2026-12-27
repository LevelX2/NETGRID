import { readFileSync } from "node:fs";
import type { LegalAction } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import {
  AI_PLAY_STRENGTH_PILOT_ENV,
  BASIC_SETUP_PILOT_MODE,
  CORP_SCORE_WINDOW_PILOT_MODE,
  RUNNER_SAFE_ACCESS_PILOT_MODE,
  pilotScopeAllowsAction,
  semanticPilotChoice,
  type AiPlayStrengthPilotScope,
} from "../decision/pilot-scope-registry";
import {
  buildTargetChoiceShadowReport,
  type TargetChoiceShadowReport,
} from "../decision/target-choice-shadow";
import type { SemanticRuntimeChoice } from "../runtime/semantic-runtime-types";
import { containsForbiddenSemanticMarker } from "../diagnostics/semantic-redaction";
import {
  REAL_ENGINE_DECISION_CORPUS_SCENARIO_IDS,
  REAL_ENGINE_TARGET_CHOICE_FOLLOWUP_CANDIDATE_KINDS,
  SELFPLAY_PROMOTED_REAL_ENGINE_CORPUS_SCENARIO_IDS,
  buildSelfplayPromotedRealEngineCorpusScenarios,
} from "./real-engine-decision-corpus-fixtures";
import { createCorpusScenarioReader } from "./real-engine-decision-corpus.test-support";
import {
  buildRealEngineDecisionCorpus,
  type RealEngineDecisionCorpusSample,
  type RealEngineDecisionCorpusScenario,
} from "./real-engine-decision-corpus";
import { buildTargetChoiceSelectedChoicesReadinessReport } from "./target-choice-shadow-readiness";

const corpusScenarios = createCorpusScenarioReader();

describe("RealEngineDecisionCorpus", () => {
  const originalPilot = process.env[AI_PLAY_STRENGTH_PILOT_ENV];

  afterEach(() => {
    if (originalPilot === undefined) {
      delete process.env[AI_PLAY_STRENGTH_PILOT_ENV];
    } else {
      process.env[AI_PLAY_STRENGTH_PILOT_ENV] = originalPilot;
    }
  });

  it("builds the activation-track corpus from real Engine LegalActions", () => {
    const scenarios = corpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);

    expect(scenarios.map((scenario) => scenario.scenarioId)).toEqual(
      REAL_ENGINE_DECISION_CORPUS_SCENARIO_IDS,
    );
    expect(scenarios.length).toBe(
      REAL_ENGINE_DECISION_CORPUS_SCENARIO_IDS.length,
    );
    expect(samples.map((sample) => sample.scenarioId)).toEqual(
      REAL_ENGINE_DECISION_CORPUS_SCENARIO_IDS,
    );
    expect(samples.length).toBe(scenarios.length);
    expect(REAL_ENGINE_DECISION_CORPUS_SCENARIO_IDS.length).toBe(53);
    expect(samples.filter((sample) => sample.legalActionCount === 0)).toEqual(
      [],
    );
    expect(samples.filter((sample) => sample.candidateCount === 0)).toEqual([]);

    for (const sample of samples) {
      const scenario = scenarioFor(scenarios, sample.scenarioId);
      expect(sample.frame.legalActionIds).toEqual(
        scenario.input.legalActions.map((action) => action.actionId),
      );
      expect(sample.candidateCount).toBe(sample.legalActionCount);
      expect(
        traceActionIds(sample).every((id) =>
          sample.frame.legalActionIds.includes(id),
        ),
      ).toBe(true);
      expect(containsForbiddenSemanticMarker(sample)).toBe(false);
      expect(sample.trace.noRuntimeEffect).toBe(true);
      expect(sample.trace.selectedActionId).toBeUndefined();
      expect(sample.deckDoctrine).toBeDefined();
      expect(sample.deckDoctrine?.scope).toBe("diagnostic_only");
      expect(sample.deckDoctrine?.productiveUseAllowed).toBe(false);
      expect(sample.evidence).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^deck_doctrine:/),
          expect.stringMatching(/^deck_doctrine_status:/),
        ]),
      );
    }

    expect(actionTypesFor(scenarios, "runner_real_tag_cleanup")).toContain(
      "remove_tag",
    );
    expect(
      actionTypesFor(scenarios, "corp_real_score_agenda_window"),
    ).toContain("score_agenda");
    expect(
      actionTypesFor(scenarios, "corp_real_advance_score_window"),
    ).toContain("advance_card");
    expect(
      actionTypesFor(scenarios, "corp_real_target_choice_multi_score_payload"),
    ).toContain("score_agenda");
    expect(
      actionTypesFor(
        scenarios,
        "corp_real_target_choice_multi_advance_payload",
      ),
    ).toContain("advance_card");
    expect(actionTypesFor(scenarios, "corp_real_rez_value_window")).toContain(
      "rez_ice",
    );
    expect(
      actionTypesFor(scenarios, "corp_real_rez_too_expensive_decline"),
    ).toContain("decline_rez");
    expect(actionTypesFor(scenarios, "runner_real_remote_probe")).toContain(
      "start_run",
    );
    expect(
      actionTypesFor(scenarios, "corp_real_remote_defense_setup"),
    ).toContain("install_card");
    expect(
      actionTypesFor(scenarios, "runner_real_remote_known_agenda_contest"),
    ).toContain("start_run");
    expect(
      actionTypesFor(scenarios, "runner_real_target_choice_hq_remote_mix"),
    ).toContain("start_run");
    expect(
      actionTypesFor(scenarios, "runner_real_target_choice_discard_choice"),
    ).toContain("resolve_choice");
    expect(
      actionTypesFor(scenarios, "corp_real_score_now_vs_gain_credit"),
    ).toContain("score_agenda");
    expect(
      actionTypesFor(scenarios, "corp_real_rez_affordable_outer_ice"),
    ).toContain("rez_ice");
    expect(
      sampleFor(samples, "runner_real_low_credits").leagueExpectation
        ?.expectedTopActionTypes,
    ).toEqual(["start_run", "play_event", "gain_credit"]);
    expect(
      sampleFor(samples, "runner_real_low_credits").leagueExpectation
        ?.pilotEligibleScopes,
    ).toEqual(["runner_safe_access"]);
    expect(
      sampleFor(samples, "runner_real_low_credits").leagueExpectation
        ?.forbiddenMistakes,
    ).toEqual(["missed_safe_access"]);
    expect(
      sampleFor(samples, "runner_real_low_credits").leagueExpectation?.evidence,
    ).toEqual(
      expect.arrayContaining([
        "league_expectation_source:corpus_metadata:runner_real_low_credits",
      ]),
    );
  });

  it("isolates nested scenario inputs and keeps live Engine callbacks out of data fixtures", () => {
    const first = corpusScenarios()[0]!;
    const ids = first.input.legalActions.map((action) => action.actionId);
    expect(ids.length).toBeGreaterThan(0);
    expect(first).not.toHaveProperty("applyEngineSelection");
    expect(first).not.toHaveProperty("engineOptions");
    first.input.legalActions.length = 0;
    const second = corpusScenarios()[0]!;
    expect(second.input.legalActions.map((action) => action.actionId)).toEqual(
      ids,
    );
  });

  it("keeps every annotated decision scenario open to a real competing action", () => {
    const scenarios = corpusScenarios().filter(
      (scenario) => scenario.leagueExpectation,
    );

    expect(scenarios).toHaveLength(20);
    for (const scenario of scenarios) {
      const expectedTypes = new Set(
        scenario.leagueExpectation?.expectedTopActionTypes ?? [],
      );
      const forbiddenTypes = new Set(
        scenario.leagueExpectation?.forbiddenTopActionTypes ?? [],
      );
      const expectedActions = scenario.input.legalActions.filter((action) =>
        expectedTypes.has(action.type),
      );
      const competingActions = scenario.input.legalActions.filter(
        (action) => !expectedTypes.has(action.type),
      );
      const forbiddenActions = scenario.input.legalActions.filter((action) =>
        forbiddenTypes.has(action.type),
      );
      const safeActions = scenario.input.legalActions.filter(
        (action) => !forbiddenTypes.has(action.type),
      );

      if (expectedTypes.size > 0) {
        expect(
          expectedActions.length,
          `${scenario.scenarioId} must expose the expected Engine action`,
        ).toBeGreaterThan(0);
        if (!expectedTypes.has("resolve_choice")) {
          expect(
            competingActions.length,
            `${scenario.scenarioId} must not predetermine the expected result`,
          ).toBeGreaterThan(0);
        }
      }
      if (forbiddenTypes.size > 0) {
        expect(
          forbiddenActions.length,
          `${scenario.scenarioId} must expose the risky Engine action`,
        ).toBeGreaterThan(0);
        expect(
          safeActions.length,
          `${scenario.scenarioId} must expose a safe competing action`,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("keeps real run target payloads side-safe and target-alignable", () => {
    const samples = buildRealEngineDecisionCorpus(corpusScenarios());

    expect(
      hasServerTargetContext(
        sampleFor(samples, "runner_real_safe_hq_access"),
        "hq",
      ),
    ).toBe(true);
    expect(
      hasServerTargetContext(
        sampleFor(samples, "runner_real_safe_rd_access"),
        "rd",
      ),
    ).toBe(true);
    expect(
      hasServerTargetContext(
        sampleFor(samples, "runner_real_remote_score_threat"),
        "r1",
      ),
    ).toBe(true);
  });

  it("builds target choice reports from real Engine payload targets", () => {
    const scenarios = corpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);

    for (const [scenarioId, serverId] of [
      ["runner_real_safe_hq_access", "hq"],
      ["runner_real_safe_rd_access", "rd"],
      ["runner_real_remote_score_threat", "r1"],
    ] as const) {
      const scenario = scenarioFor(scenarios, scenarioId);
      const sample = sampleFor(samples, scenarioId);
      const action = scenario.input.legalActions.find(
        (candidate) => candidate.payload?.serverId === serverId,
      );
      if (!action) {
        throw new Error(
          `Missing real Engine action for ${scenarioId}:${serverId}`,
        );
      }
      const semanticCandidate = sample.frame.actionCandidates.find(
        (candidate) => candidate.actionId === action.actionId,
      );
      const report = buildTargetChoiceShadowReport({
        action,
        ...(semanticCandidate ? { candidate: semanticCandidate } : {}),
      });

      expect(report.rankedOptions).toEqual([
        expect.objectContaining({
          requirementId: "payload.serverId",
          optionId: serverId,
          kind: "target_option",
        }),
      ]);
      expect(report.rankedOptions[0]?.evidence).toEqual(
        expect.arrayContaining([
          "target_option_source:legal_action_payload",
          "target_payload_key:serverId",
        ]),
      );
      expect(report.blockedRequirements).toEqual([]);
      expect(report.selectionOutput).toEqual({
        selectedChoicesCreated: false,
        selectedTargetsCreated: false,
      });
      expect(report.productiveUseAllowed).toBe(false);
      expect(report.runtimeConsumerStatus).toBe("none");
      expect(containsForbiddenSemanticMarker(report)).toBe(false);
    }
  });

  it("covers expanded target-choice corpus scenarios with real Engine reports", () => {
    const scenarios = corpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);
    const discardScenario = scenarioFor(
      scenarios,
      "runner_real_target_choice_discard_choice",
    );
    const discardAction = actionOfType(discardScenario, "resolve_choice");
    const discardReport = buildTargetChoiceShadowReport({
      action: discardAction,
      candidate: candidateFor(samples, discardScenario, discardAction),
    });

    expect(discardReport.scorecard).toMatchObject({
      coverageStatus: "covered",
      choiceOptionCount:
        discardAction.choiceRequirements?.[0]?.optionIds.length,
      targetOptionCount: 0,
    });
    expect(discardReport.selectionOutput).toEqual({
      selectedChoicesCreated: false,
      selectedTargetsCreated: false,
    });

    let corpPayloadReportCount = 0;
    for (const scenarioId of [
      "corp_real_target_choice_multi_score_payload",
      "corp_real_target_choice_multi_advance_payload",
    ] as const) {
      const scenario = scenarioFor(scenarios, scenarioId);
      const sample = sampleFor(samples, scenarioId);
      const reports = scenario.input.legalActions
        .filter(
          (action) =>
            action.type === "score_agenda" || action.type === "advance_card",
        )
        .map((action) =>
          buildTargetChoiceShadowReport({
            action,
            candidate: candidateFor(samples, scenario, action),
          }),
        );
      corpPayloadReportCount += reports.length;

      expect(reports.length).toBeGreaterThanOrEqual(1);
      expect(
        reports.every((report) => report.scorecard.targetOptionCount > 0),
      ).toBe(true);
      expect(
        reports.every(
          (report) => report.selectionOutput.selectedTargetsCreated === false,
        ),
      ).toBe(true);
      expect(containsForbiddenSemanticMarker({ sample, reports })).toBe(false);
    }
    expect(corpPayloadReportCount).toBeGreaterThanOrEqual(2);
  });

  it("covers target choice wouldSelect dry-runs with real Engine target and choice actions", () => {
    const scenarios = corpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);
    const serverScenario = scenarioFor(
      scenarios,
      "runner_real_target_choice_hq_remote_mix",
    );
    const serverAction = serverScenario.input.legalActions.find(
      (action) => action.payload?.serverId === "r1",
    );
    if (!serverAction) throw new Error("Missing r1 run action");
    const serverReport = buildTargetChoiceShadowReport({
      action: serverAction,
      candidate: candidateFor(samples, serverScenario, serverAction),
      utilityFamilies: ["remote_contest"],
      opportunities: [
        {
          opportunity: "remote_contest_window",
          priority: "critical",
          side: "runner",
          targetId: "r1",
          evidence: ["test:real_engine_remote_target"],
        },
      ],
    });

    expect(serverReport.selectionOutput).toMatchObject({
      selectedChoicesCreated: false,
      selectedTargetsCreated: false,
      wouldSelect: {
        requirementId: "payload.serverId",
        optionId: "r1",
        confidence: "high",
      },
    });

    const discardScenario = scenarioFor(
      scenarios,
      "runner_real_target_choice_discard_choice",
    );
    const discardAction = actionOfType(discardScenario, "resolve_choice");
    const preferredOption = discardAction.choiceRequirements?.[0]?.optionIds[0];
    if (!preferredOption) throw new Error("Missing discard option");
    const choiceReport = buildTargetChoiceShadowReport({
      action: discardAction,
      candidate: candidateFor(samples, discardScenario, discardAction),
      preferredOptionIds: [preferredOption],
    });

    expect(choiceReport.selectionOutput).toMatchObject({
      selectedChoicesCreated: false,
      selectedTargetsCreated: false,
      wouldSelect: {
        optionId: preferredOption,
        confidence: "medium",
      },
    });

    const { payload: _payload, ...serverActionWithoutPayload } = serverAction;
    const engineOnlyReport = buildTargetChoiceShadowReport({
      action: {
        ...serverActionWithoutPayload,
        actionId: "engine-only-target",
        targetRequirements: [
          {
            id: "secret",
            kind: "card",
            visibility: "engine_only",
          },
        ],
      },
    });
    expect(engineOnlyReport.selectionOutput.wouldSelect).toBeUndefined();

    const tieReport = buildTargetChoiceShadowReport({
      action: {
        ...discardAction,
        actionId: "multi-target-tie",
        choiceRequirements: [
          {
            choiceId: "tie",
            minSelections: 1,
            maxSelections: 1,
            optionIds: ["left", "right"],
          },
        ],
      },
    });
    expect(tieReport.selectionOutput.wouldSelect).toBeUndefined();
  });

  it("promotes real Engine target-choice followups into readiness candidates", () => {
    const scenarios = corpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);
    const serverScenario = scenarioFor(
      scenarios,
      "runner_real_target_choice_hq_remote_mix",
    );
    const serverAction = serverScenario.input.legalActions.find(
      (action) => action.payload?.serverId === "r1",
    );
    if (!serverAction) throw new Error("Missing r1 run action");
    const discardScenario = scenarioFor(
      scenarios,
      "runner_real_target_choice_discard_choice",
    );
    const discardAction = actionOfType(discardScenario, "resolve_choice");
    const { payload: _payload, ...serverActionWithoutPayload } = serverAction;
    const missingSideSafeOptions = buildTargetChoiceShadowReport({
      action: {
        ...serverActionWithoutPayload,
        actionId: "real-engine-missing-side-safe-options",
        targetRequirements: [
          {
            id: "server",
            kind: "server",
            visibility: "known_to_actor",
          },
        ],
      },
    });
    const hiddenInfoBlocked: TargetChoiceShadowReport = {
      ...missingSideSafeOptions,
      actionId: "real-engine-hidden-info-blocked",
      blockedRequirements: [
        {
          requirementId: "server",
          kind: "server",
          reason: "no_side_safe_options",
          evidence: ["hidden_info_blocked"],
        },
      ],
      scorecard: {
        ...missingSideSafeOptions.scorecard,
        noSideSafeOptionsBlockedCount: 0,
        blockedRequirementCount: 1,
      },
    };
    const report = buildTargetChoiceSelectedChoicesReadinessReport([
      {
        scenarioId: "real-engine-target-choice-followups",
        reports: [
          buildTargetChoiceShadowReport({
            action: {
              ...serverActionWithoutPayload,
              actionId: "real-engine-engine-only-target",
              targetRequirements: [
                {
                  id: "secret",
                  kind: "card",
                  visibility: "engine_only",
                },
              ],
            },
          }),
          hiddenInfoBlocked,
          missingSideSafeOptions,
          buildTargetChoiceShadowReport({
            action: {
              ...serverActionWithoutPayload,
              actionId: "real-engine-scorecard-unclear",
              targetRequirements: [],
            },
          }),
          buildTargetChoiceShadowReport({
            action: {
              ...discardAction,
              actionId: "real-engine-tie-without-preference",
              choiceRequirements: [
                {
                  choiceId: "tie",
                  minSelections: 1,
                  maxSelections: 1,
                  optionIds: ["left", "right"],
                },
              ],
            },
            candidate: {
              ...candidateFor(samples, discardScenario, discardAction),
              actionId: "real-engine-tie-without-preference",
            },
          }),
        ],
      },
    ]);

    expect(
      report.followupCandidates.map((candidate) => candidate.kind).sort(),
    ).toEqual([...REAL_ENGINE_TARGET_CHOICE_FOLLOWUP_CANDIDATE_KINDS].sort());
    expect(report.followupCandidates).toHaveLength(5);
    expect(report.evidence).toEqual(
      expect.arrayContaining(["followup_candidate_count:5"]),
    );
    expect(containsForbiddenSemanticMarker(report)).toBe(false);
  });

  it("keeps scenario fixture mutations behind the real engine fixture builder", () => {
    const source = readFileSync(
      new URL("./real-engine-decision-corpus-fixtures.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toMatch(
      /\bstate\.(?:runner|corp|cardInstances)\b[^\n;]*=/,
    );
  });

  it("promotes selfplay findings into a separate real Engine corpus slice", () => {
    const scenarios = buildSelfplayPromotedRealEngineCorpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);

    expect(scenarios.map((scenario) => scenario.scenarioId)).toEqual(
      SELFPLAY_PROMOTED_REAL_ENGINE_CORPUS_SCENARIO_IDS,
    );
    expect(samples).toHaveLength(5);
    expect(samples.every((sample) => sample.legalActionCount > 0)).toBe(true);
    expect(samples.every((sample) => sample.trace.noRuntimeEffect)).toBe(true);
    expect(
      samples.every((sample) =>
        sample.frame.evidence.some((entry) =>
          entry.startsWith("selfplay_promotion:"),
        ),
      ),
    ).toBe(true);
    expect(containsForbiddenSemanticMarker(samples)).toBe(false);
  });

  it("validates play-strength pilot scopes against real Engine corpus samples", () => {
    const scenarios = corpusScenarios();
    const samples = buildRealEngineDecisionCorpus(scenarios);

    const basicPositive = sampleFor(samples, "corp_real_basic_economy_draw");
    expect(
      pilotDecisionFor(scenarios, basicPositive, BASIC_SETUP_PILOT_MODE)
        .allowed,
    ).toBe(true);
    expect(
      pilotChoiceFor(scenarios, basicPositive, BASIC_SETUP_PILOT_MODE)?.choice
        .action.actionId,
    ).toBe(topAction(basicPositive).actionId);
    expect(
      pilotDecisionFor(
        scenarios,
        sampleFor(samples, "runner_real_safe_hq_access"),
        BASIC_SETUP_PILOT_MODE,
      ).allowed,
    ).toBe(false);
    expect(
      pilotDecisionFor(
        scenarios,
        sampleFor(samples, "corp_real_score_agenda_window"),
        BASIC_SETUP_PILOT_MODE,
      ).allowed,
    ).toBe(false);

    const runnerPositive = sampleFor(samples, "runner_real_safe_hq_access");
    const runnerPositiveDecision = pilotDecisionFor(
      scenarios,
      runnerPositive,
      RUNNER_SAFE_ACCESS_PILOT_MODE,
    );
    expect(runnerPositiveDecision.allowed).toBe(true);
    expect(runnerPositiveDecision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^credits_after_run:/),
        "steal_or_trash_affordable:unknown",
        "risky_universal_coverage:false",
        "score_threat:false",
      ]),
    );
    expect(
      pilotChoiceFor(scenarios, runnerPositive, RUNNER_SAFE_ACCESS_PILOT_MODE)
        ?.choice.action.actionId,
    ).toBe(topAction(runnerPositive).actionId);
    const remoteThreatDecision = pilotDecisionFor(
      scenarios,
      sampleFor(samples, "runner_real_remote_score_threat"),
      RUNNER_SAFE_ACCESS_PILOT_MODE,
    );
    expect(remoteThreatDecision.allowed).toBe(false);
    expect(remoteThreatDecision.reason).toBe(
      "runner_safe_access_non_central_target",
    );
    expect(
      pilotScopeAllowsAction({
        scope: RUNNER_SAFE_ACCESS_PILOT_MODE,
        frame: runnerPositive.frame,
        action: {
          ...legalActionFor(scenarios, runnerPositive),
          payload: { serverId: "remote_missing" },
        },
        top: topAction(runnerPositive),
      }).allowed,
    ).toBe(false);

    const corpPositive = sampleFor(samples, "corp_real_score_agenda_window");
    expect(
      pilotDecisionFor(scenarios, corpPositive, CORP_SCORE_WINDOW_PILOT_MODE)
        .allowed,
    ).toBe(true);
    expect(
      pilotChoiceFor(scenarios, corpPositive, CORP_SCORE_WINDOW_PILOT_MODE)
        ?.choice.action.actionId,
    ).toBe(topAction(corpPositive).actionId);
    expect(
      pilotDecisionFor(
        scenarios,
        sampleFor(samples, "corp_real_advance_score_window"),
        CORP_SCORE_WINDOW_PILOT_MODE,
      ).allowed,
    ).toBe(false);
    expect(
      pilotDecisionFor(
        scenarios,
        sampleFor(samples, "corp_real_rez_value_window"),
        CORP_SCORE_WINDOW_PILOT_MODE,
      ).allowed,
    ).toBe(false);
  });
});

function scenarioFor(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  scenarioId: string,
): RealEngineDecisionCorpusScenario {
  const scenario = scenarios.find(
    (candidate) => candidate.scenarioId === scenarioId,
  );
  if (!scenario) throw new Error(`Missing scenario ${scenarioId}`);
  return scenario;
}

function sampleFor(
  samples: readonly RealEngineDecisionCorpusSample[],
  scenarioId: string,
): RealEngineDecisionCorpusSample {
  const sample = samples.find(
    (candidate) => candidate.scenarioId === scenarioId,
  );
  if (!sample) throw new Error(`Missing sample ${scenarioId}`);
  return sample;
}

function actionTypesFor(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  scenarioId: string,
): LegalAction["type"][] {
  return scenarioFor(scenarios, scenarioId).input.legalActions.map(
    (action) => action.type,
  );
}

function actionOfType(
  scenario: RealEngineDecisionCorpusScenario,
  actionType: LegalAction["type"],
): LegalAction {
  const action = scenario.input.legalActions.find(
    (candidate) => candidate.type === actionType,
  );
  if (!action) {
    throw new Error(`Missing ${actionType} in ${scenario.scenarioId}`);
  }
  return action;
}

function candidateFor(
  samples: readonly RealEngineDecisionCorpusSample[],
  scenario: RealEngineDecisionCorpusScenario,
  action: LegalAction,
): RealEngineDecisionCorpusSample["frame"]["actionCandidates"][number] {
  const sample = sampleFor(samples, scenario.scenarioId);
  const candidate = sample.frame.actionCandidates.find(
    (frameCandidate) => frameCandidate.actionId === action.actionId,
  );
  if (!candidate) {
    throw new Error(
      `Missing candidate ${scenario.scenarioId}:${action.actionId}`,
    );
  }
  return candidate;
}

function traceActionIds(sample: RealEngineDecisionCorpusSample): string[] {
  return [
    ...sample.trace.rankedActions.map((action) => action.actionId),
    ...sample.trace.rejectedActions.map((action) => action.actionId),
    ...(sample.trace.selectedActionId ? [sample.trace.selectedActionId] : []),
  ];
}

function hasServerTargetContext(
  sample: RealEngineDecisionCorpusSample,
  serverId: string,
): boolean {
  return sample.frame.actionCandidates.some(
    (candidate) =>
      candidate.semanticActionType === "run.start" &&
      candidate.targetContext?.availableTargets?.some(
        (target) =>
          target.targetKind === "server" && target.targetId === serverId,
      ) === true,
  );
}

function pilotDecisionFor(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  sample: RealEngineDecisionCorpusSample,
  scope: AiPlayStrengthPilotScope,
) {
  return pilotScopeAllowsAction({
    scope,
    frame: sample.frame,
    action: legalActionFor(scenarios, sample),
    top: topAction(sample),
  });
}

function pilotChoiceFor(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  sample: RealEngineDecisionCorpusSample,
  scope: AiPlayStrengthPilotScope,
) {
  process.env[AI_PLAY_STRENGTH_PILOT_ENV] = scope;
  return semanticPilotChoice({
    frame: sample.frame,
    trace: sample.trace,
    currentChoice: fallbackRuntimeChoice(scenarios, sample),
    choices: runtimeChoicesFor(scenarios, sample),
  });
}

function topAction(
  sample: RealEngineDecisionCorpusSample,
): RealEngineDecisionCorpusSample["trace"]["rankedActions"][number] {
  const top = sample.trace.rankedActions[0];
  if (!top) throw new Error(`Missing top action for ${sample.scenarioId}`);
  return top;
}

function legalActionFor(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  sample: RealEngineDecisionCorpusSample,
): LegalAction {
  const top = topAction(sample);
  const action = scenarioFor(
    scenarios,
    sample.scenarioId,
  ).input.legalActions.find((candidate) => candidate.actionId === top.actionId);
  if (!action) throw new Error(`Missing LegalAction ${top.actionId}`);
  return action;
}

function runtimeChoicesFor(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  sample: RealEngineDecisionCorpusSample,
): SemanticRuntimeChoice[] {
  const top = topAction(sample);
  return scenarioFor(scenarios, sample.scenarioId).input.legalActions.map(
    (action) => ({
      action,
      scopeId: "real_engine_corpus",
      score:
        action.actionId === top.actionId
          ? top.score
          : Math.max(top.score - 40, 0),
      scoreBreakdown: [
        {
          key: "real_engine_corpus_score",
          label: "Real engine corpus score",
          value:
            action.actionId === top.actionId
              ? top.score
              : Math.max(top.score - 40, 0),
          reason: sample.scenarioId,
        },
      ],
      reasonCode: `real_engine_corpus.${sample.scenarioId}`,
      explanation: "real engine corpus candidate",
      evidence: [`scenario:${sample.scenarioId}`, `action:${action.actionId}`],
    }),
  );
}

function fallbackRuntimeChoice(
  scenarios: readonly RealEngineDecisionCorpusScenario[],
  sample: RealEngineDecisionCorpusSample,
): SemanticRuntimeChoice {
  const top = topAction(sample);
  const fallbackAction =
    scenarioFor(scenarios, sample.scenarioId).input.legalActions.find(
      (action) => action.actionId !== top.actionId,
    ) ?? legalActionFor(scenarios, sample);
  return {
    action: fallbackAction,
    scopeId: "real_engine_corpus_fallback",
    score: Math.max(top.score - 40, 0),
    scoreBreakdown: [
      {
        key: "real_engine_corpus_fallback_score",
        label: "Real engine corpus fallback score",
        value: Math.max(top.score - 40, 0),
        reason: sample.scenarioId,
      },
    ],
    reasonCode: `real_engine_corpus.fallback.${sample.scenarioId}`,
    explanation: "real engine corpus fallback",
    evidence: [`fallback:${fallbackAction.actionId}`],
  };
}
