import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  CARD_DEFINITIONS_BY_ID,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "../../corp/defense/maintenance-preparation";
import * as contributions from "../../plans/corp-action-disposition-contributors";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import * as registry from "../../../../engine/src/card-implementations/registry";
import { isActiveCardImplementationStartOfCorpTurnSource } from "../../../../engine/src/ability-engine/card-implementation-runtime-lifecycle-start";

const f = JSON.parse(
  readFileSync(
    new URL(
      "./fixtures/floodgate-lifecycle-activity-234.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  state: GameState;
  actorContext: Parameters<typeof buildAiDecisionInput>[2];
};
afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});
function prepared(state = structuredClone(f.state)) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const before = hashState(state);
  const input = buildAiDecisionInput(state, "corp", f.actorContext),
    action = input.legalActions.find(
      (a) => a.type === "rez_card" && a.source === "c3va",
    )!;
  expect(hashState(state)).toBe(before);
  expect(action).toBeDefined();
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const candidate = candidates.find((c) => c.actionId === action.actionId)!;
  const preparation = assessMaintenancePreparation(input, candidate, [])!;
  return {
    state,
    input,
    action,
    candidate,
    currentHead: preparation.currentHead,
    assessment: preparation.futureAssessment,
  };
}
function execute(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

function expectDeferredCurrentHeadToComplete(p: ReturnType<typeof prepared>) {
  expect(p.currentHead.status).toBe("deferred");
  expect(p.state.corp.clicks).toBe(0);
  const decision = chooseAiAction(p.input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const selected = p.input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(selected).toMatchObject({ type: "end_turn" });
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: p.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  execute(p.state, selected);
}
it("binds current prices and inactive stolen-agenda lifecycle eligibility through the complete-turn route", () => {
  const p = prepared();
  expect(p.state.corp.credits).toBe(22);
  expect(p.state.corp.clicks).toBe(0);
  expect(p.state.runner.scoreArea).toContain("c2m5");
  expect(p.state.corp.scoreArea).not.toContain("c2m5");
  expect(p.state.corp.servers.find((s) => s.id === "hq")!.root).toEqual([
    "c3va",
    "c3k5",
  ]);
  expect(p.input.legalActions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: "rez_card",
        source: "c3va",
        costs: [{ credits: 1 }],
      }),
      expect.objectContaining({
        type: "rez_card",
        source: "c3k5",
        costs: [{ credits: 0 }],
      }),
      expect.objectContaining({
        type: "rez_card",
        source: "c3bp",
        costs: [{ credits: 4 }],
      }),
      expect.objectContaining({ type: "end_turn", costs: [] }),
    ]),
  );
  expect(p.candidate).toMatchObject({
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    costProfile: { costKnownStatus: "known", creditCost: 1, clickCost: 0 },
  });
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryStatus: "not_evaluated",
    currentReceiverIds: ["c3k5"],
    targets: [
      {
        cardInstanceId: "c3k5",
        before: { totalCost: 4, canTrash: true },
        after: { totalCost: 7, canTrash: true },
      },
    ],
  });
  expect(p.assessment).toMatchObject({
    unknown: false,
    entryStatus: "conditional_model_evaluated",
    conditionalPriceKnown: true,
    currentSetupRejected: true,
    productive: false,
  });
  const original = contributions.collectCorpActionDispositions,
    observed: unknown[] = [];
  vi.spyOn(contributions, "collectCorpActionDispositions").mockImplementation(
    (...args) => {
      const result = original(...args);
      observed.push(...result);
      return result;
    },
  );
  const decision = chooseAiAction(p.input),
    plan = decision.decisionDebug!.planFirstDecision!,
    selected = p.input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
  expect(selected.type).toBe("end_turn");
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: p.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(observed).toContainEqual(
    expect.objectContaining({
      actionId: p.action.actionId,
      ownerModuleId: "corp.defend_servers",
      disposition: "explicitly_nonproductive",
      evidenceCode: expect.stringContaining(
        "receiver_current_function_has_no_prerequisites_or_bound_support",
      ),
    }),
  );
  for (const source of ["c3k5", "c3bp"]) {
    const offered = p.input.legalActions.find(
      (action) => action.type === "rez_card" && action.source === source,
    )!;
    expect(offered).toBeDefined();
    expect(observed).toContainEqual(
      expect.objectContaining({
        actionId: offered.actionId,
        ownerModuleId: "corp.economy",
        disposition: "explicitly_nonproductive",
      }),
    );
  }
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const after = execute(p.state, selected);
  expect(after.stateVersion).toBe(p.state.stateVersion + 1);
  expect(after.corp.credits).toBe(22);
  expect(after.cardInstances.c3va!.rezzed).toBe(false);
  expect(after.cardInstances.c3k5!.rezzed).toBe(false);
  for (const side of ["corp", "runner"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(p.state, side))),
    ).not.toContain("corpMaintenancePreparationQuote");
});

it.each([
  [3, null, null],
  [4, null, 0],
  [5, null, 1],
  [6, 0, 2],
  [7, 1, 3],
  [11, 5, 7],
] as const)(
  "retains the exact price boundaries and complete static budget frames at cash=%s",
  (cash, current, next) => {
    const state = structuredClone(f.state);
    state.runner.credits = cash;
    const p = prepared(state);
    expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
      complete: true,
      entryStatus: "not_evaluated",
      targets: [
        {
          before: { totalCost: 4, canTrash: cash >= 4 },
          after: { totalCost: 7, canTrash: cash >= 7 },
        },
      ],
    });
    expect(p.assessment).toMatchObject({
      unknown: false,
      productive: false,
      currentSetupRejected: true,
      entryBudget: {
        complete: true,
        profiles: [
          {
            frames: [
              { horizon: "current", maximumRemainingNormalCredits: current },
              {
                horizon: "next_runner_turn",
                maximumRemainingNormalCredits: next,
              },
            ],
          },
        ],
      },
    });
    const decision = chooseAiAction(p.input);
    const selected = p.input.legalActions.find(a => a.actionId === decision.actionId)!;
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(plan.route).toMatchObject({ actionId: selected.actionId, stateVersion: state.stateVersion });
    expect(selected.actionId).not.toBe(p.action.actionId);
    // The separate R1 campaign is safe behind its funded ICE only at low Runner cash.
    if (cash < 7) {
      expect(selected).toMatchObject({ type: "rez_card", source: "c3bp", costs: [{ credits: 4 }] });
      expect(plan.selectedPlan).toMatchObject({
        moduleId: "corp.economy",
        evidenceCodes: expect.arrayContaining(["corp_deferred_start_campaign:rez:r1:funded_ice"]),
      });
    } else {
      expect(selected.type).toBe("end_turn");
      expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
    }
    const after = execute(state, selected);
    expect(after.cardInstances.c3va!.rezzed).toBe(false);
    expect(after.cardInstances.c3bp!.rezzed).toBe(cash < 7);
    expect(after.corp.credits).toBe(state.corp.credits - (cash < 7 ? 4 : 0));
  },
);

function activeScoreState() {
  const state = structuredClone(f.state),
    id = "c2m5",
    retired = "c2lp";
  state.runner.scoreArea = state.runner.scoreArea.filter((c) => c !== id);
  state.corp.scoreArea = state.corp.scoreArea.filter((c) => c !== retired);
  state.corp.archives.push(retired);
  state.cardInstances[retired]!.zone = { side: "corp", zone: "archives" };
  state.cardInstances[retired]!.rezzed = false;
  state.corp.scoreArea.push(id);
  state.cardInstances[id]!.zone = { side: "corp", zone: "scoreArea" };
  return state;
}
it("uses the normative zone eligibility and keeps the same undeclared active Corp-score lifecycle unresolved", () => {
  const inactive = structuredClone(f.state),
    active = activeScoreState(),
    definition =
      CARD_DEFINITIONS_BY_ID[inactive.cardInstances.c2m5!.definitionId]!;
  expect(
    isActiveCardImplementationStartOfCorpTurnSource(
      inactive,
      "c2m5",
      definition,
    ),
  ).toBe(false);
  expect(
    isActiveCardImplementationStartOfCorpTurnSource(active, "c2m5", definition),
  ).toBe(true);
  const p = prepared(active);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unmodeled_background_transition",
    entryStatus: "not_evaluated",
  });
  expect(p.assessment).toMatchObject({
    unknown: true,
    conditionalPriceKnown: false,
    currentSetupRejected: false,
  });
  expectDeferredCurrentHeadToComplete(p);
});

// Declaration-extension fixtures only. All offered actions, costs, facts and
// plans still come from the actual Engine; no offer or quote is fabricated.
type Implementation = NonNullable<
  ReturnType<typeof registry.cardImplementationForDefinitionId>
>;
function extendDefinition(id: number, extend: (v: Implementation) => void) {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (definition) => {
      const v = original(definition);
      if (!v || definition !== id) return v;
      const copy = structuredClone(v);
      extend(copy);
      return copy;
    },
  );
}
it.each([
  "active nested hook",
  "inactive other modifier",
  "inactive unknown event",
  "inactive unknown family",
] as const)(
  "does not waive %s when one lifecycle event is inactive",
  (kind) => {
    extendDefinition(kind === "active nested hook" ? 421 : 423, (v) => {
      if (kind === "active nested hook")
        Object.assign(v.lifecycle!, {
          start_of_corp_turn: [
            {
              condition: { kind: "source_has_hosted_credits" },
              effects: [
                {
                  kind: "take_hosted_credits",
                  source: "source",
                  recipient: "controller",
                  amount: 1,
                  mode: "up_to_amount_if_available",
                  visibility: "public",
                },
              ],
              unknownCurrentTrigger: true,
            },
          ],
        });
      if (kind === "inactive other modifier")
        Object.assign(v, {
          modifiers: [
            {
              kind: "hand_size",
              operation: "increase",
              amount: 1,
              activeWhile: "scored",
              sourceZone: "corp_scored_agenda",
              side: "corp",
              visibility: "public",
            },
          ],
        });
      if (kind === "inactive unknown event")
        Object.assign(v.lifecycle!, {
          on_any_source_rez: [{ kind: "gain_credits", amount: 1 }],
        });
      if (kind === "inactive unknown family")
        Object.assign(v, { unknownCurrentTax: { amount: 1 } });
    });
    const p = prepared();
    expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
      complete: false,
      reason: "unmodeled_background_transition",
    });
    expect(p.assessment).toMatchObject({
      unknown: true,
      currentSetupRejected: false,
    });
    expectDeferredCurrentHeadToComplete(p);
  },
);

it("rechecks background eligibility after an actual rez instead of retaining the former inactive slice", () => {
  extendDefinition(538, (v) => {
    v.lifecycle!.start_of_corp_turn = [
      {
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ];
  });
  const p = prepared();
  expect(p.action.corpMaintenancePreparationQuote?.complete).toBe(true);
  const background = p.input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === "c3bp",
  )!;
  const after = execute(p.state, background);
  expect(after.corp.credits).toBe(18);
  expect(after.cardInstances.c3bp!.rezzed).toBe(true);
  expect(after.cardInstances.c3bp!.counters?.bit).toBe(12);
  const fresh = prepared(after);
  expect(fresh.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unmodeled_background_transition",
    stateVersion: after.stateVersion,
  });
  expect(fresh.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
  });
});

it("keeps a demonstrably active Corp-score modifier unknown rather than waiving the whole background card", () => {
  const ordinary = prepared(),
    before = ordinary.input.playerView.own.maxHandSize;
  extendDefinition(421, (v) => {
    Object.assign(v, {
      modifiers: [
        {
          kind: "hand_size",
          operation: "increase",
          amount: 1,
          activeWhile: "scored",
          sourceZone: "corp_scored_agenda",
          side: "corp",
          visibility: "public",
        },
      ],
    });
  });
  const p = prepared();
  expect(p.input.playerView.own.maxHandSize).toBe(before + 1);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unmodeled_background_transition",
  });
  expect(p.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
  });
});

it("keeps a newly declared lifecycle on the actual rez source outside the supported source contract", () => {
  extendDefinition(626, (v) => {
    Object.assign(v, {
      lifecycle: {
        start_of_corp_turn: [
          {
            effects: [
              {
                kind: "gain_credits",
                recipient: "controller",
                amount: 1,
                visibility: "public",
              },
            ],
          },
        ],
      },
    });
  });
  const p = prepared();
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unsupported_maintenance_contract",
    currentReceiverIds: null,
  });
  expect(p.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
  });
});

it("preserves the neutral Hidden preflight before any opposing definition classification", () => {
  const first = structuredClone(f.state),
    ids = first.runner.rig.programs.slice(0, 2);
  for (const id of ids) first.cardInstances[id]!.faceup = false;
  const second = structuredClone(first),
    a = second.cardInstances[ids[0]!]!,
    b = second.cardInstances[ids[1]!]!;
  [a.definitionId, b.definitionId] = [b.definitionId, a.definitionId];
  const one = prepared(first),
    two = prepared(second);
  expect(one.action.corpMaintenancePreparationQuote).toEqual(
    two.action.corpMaintenancePreparationQuote,
  );
  expect(one.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
    currentReceiverIds: null,
  });
});
