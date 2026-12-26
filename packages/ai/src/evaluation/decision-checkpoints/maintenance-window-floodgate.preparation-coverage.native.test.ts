import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { AiDecisionInput, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  keepOnlyCorpHqCard,
  keepOnlyCorpHqCards,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { validateMaintenancePreparationQuote } from "../../actions/maintenance-preparation-facts";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "../../corp/defense/maintenance-preparation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/floodgate-root-preparation-123.json", import.meta.url),
    "utf8",
  ),
) as {
  state: GameState;
  actorContext: Parameters<typeof buildAiDecisionInput>[2];
};
afterEach(resetResidentPlanPortfolioMemory);
const source = "c3va";
const modes = ["install", "rez", "repair_rezzed", "repair_derezzed"] as const;
type Mode = (typeof modes)[number];
function setup(mode: Mode = "rez", receiver = false) {
  const state = structuredClone(fixture.state),
    card = state.cardInstances[source]!;
  if (mode === "install") {
    state.corp.servers.find((s) => s.id === "hq")!.root = [];
    state.corp.hq.push(source);
    card.zone = { side: "corp", zone: "hq" };
    keepOnlyCorpHqCard(state, source);
    state.corp.clicks = 1;
  } else if (mode.startsWith("repair")) {
    card.maintenance = true;
    card.rezzed = mode === "repair_rezzed";
    card.faceup = card.rezzed;
    keepOnlyCorpHqCards(state, []);
    state.corp.clicks = 1;
  }
  if (receiver) {
    // Separate consistent owner snapshot: the real deck's Adonis is the
    // additional current receiver. No future installation/access is invented.
    const target = "c3bp",
      t = state.cardInstances[target]!;
    for (const s of state.corp.servers)
      s.root = s.root.filter((id) => id !== target);
    state.corp.hq = state.corp.hq.filter((id) => id !== target);
    state.corp.rd = state.corp.rd.filter((id) => id !== target);
    state.corp.servers.find((s) => s.id === "hq")!.root.push(target);
    t.zone = { side: "corp", zone: "serverRoot", serverId: "hq" };
    t.rezzed = true;
    t.faceup = true;
    t.counters = { bit: 8 };
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const before = hashState(state);
  const input = buildAiDecisionInput(state, "corp", fixture.actorContext);
  expect(hashState(state)).toBe(before);
  const action = input.legalActions.find(
    (a) =>
      a.source === source &&
      a.type ===
        (mode === "install"
          ? "install_card"
          : mode === "rez"
            ? "rez_card"
            : "repair_card") &&
      a.payload?.serverId === "hq",
  )!;
  expect(action).toBeDefined();
  return { state, input, action };
}
function assessment(input: AiDecisionInput, action: LegalAction) {
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return assessMaintenancePreparation(
    input,
    candidates.find((c) => c.actionId === action.actionId)!,
    [],
  )?.futureAssessment;
}

it("keeps the receiverless source unrezzed and completes through its current owner and native replay", () => {
  const { state, input, action } = setup();
  expect(state.corp.credits).toBe(20);
  expect(state.corp.clicks).toBe(0);
  expect(state.corp.servers.find((s) => s.id === "hq")!.root).toEqual([source]);
  expect(state.cardInstances[source]).toMatchObject({
    definitionId: 626,
    rezzed: false,
  });
  expect(input.legalActions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: "rez_card",
        source,
        costs: [{ credits: 1 }],
      }),
      expect.objectContaining({ type: "end_turn", costs: [] }),
    ]),
  );
  expect(action).toMatchObject({
    type: "rez_card",
    source,
    expiresAtStateVersion: state.stateVersion,
  });
  expect(action.costs).toEqual([{ credits: 1 }]);
  expect(action.corpMaintenancePreparationQuote).toMatchObject({
    currentReceiverIds: [],
    entryStatus: "not_evaluated",
  });
  expect(assessment(input, action)).toMatchObject({
    productive: false,
    unknown: true,
    currentTargetsKnownEmpty: true,
    conditionalDenial: { status: "not_valued" },
  });
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!,
    selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
  expect(selected.type).toBe("end_turn");
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: selected.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.credits).toBe(20);
  expect(result.state.cardInstances[source]!.rezzed).toBe(false);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

it.each(modes)(
  "keeps current empty receivers separate from unknown future protection for %s",
  (mode) => {
    const { state, input, action } = setup(mode);
    const nativeAction = getLegalActions(state, "corp").find(
      (offer) => offer.actionId === action.actionId,
    );
    expect(nativeAction).toMatchObject({
      corpMaintenancePreparationQuote: {
        currentReceiverIds: [],
        entryStatus: "not_evaluated",
        currentCost: action.corpMaintenancePreparationQuote!.currentCost,
      },
      type: mode === "install" ? "install_card" : mode === "rez" ? "rez_card" : "repair_card",
      source,
      side: "corp",
      expiresAtStateVersion: state.stateVersion,
      payload: { serverId: "hq" },
    });
    expect(action).toMatchObject({
      type: nativeAction!.type,
      source: nativeAction!.source,
      side: nativeAction!.side,
      expiresAtStateVersion: state.stateVersion,
      costs: nativeAction!.costs,
      payload: { serverId: "hq" },
    });
    expect(action.corpMaintenancePreparationQuote).toMatchObject({
      currentReceiverIds: [],
      entryStatus: "not_evaluated",
    });
    expect(assessment(input, action)).toMatchObject({
      currentTargetsKnownEmpty: true,
      unknown: true,
      productive: false,
      conditionalDenial: { status: "not_valued" },
    });
    const decision = chooseAiAction(input),
      selected = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
    expect(selected.source).not.toBe(source);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
  },
);

it.each(modes)(
  "keeps future parent value unknown when %s has an income receiver and a known ICE-free conditional refusal",
  (mode) => {
    const { input, action } = setup(mode, true);
    expect(action.corpMaintenancePreparationQuote).toMatchObject({
      currentReceiverIds: ["c3bp"],
      entryStatus: "not_evaluated",
    });
    expect(assessment(input, action)).toMatchObject({
      currentTargetsKnownEmpty: false,
      unknown: false,
      productive: false,
      conditionalDenial: { status: "not_valued" },
      parentPotential: { status: "unknown" },
    });
  },
);

it("rejects omission of a real receiver at the view-bound owner rather than pretending empty current targets", () => {
  const { input, action } = setup("rez", true);
  Object.assign(action.corpMaintenancePreparationQuote!, {
    currentReceiverIds: [],
    currentReceiverFunctions: [],
  });
  if (action.corpMaintenancePreparationQuote!.complete)
    action.corpMaintenancePreparationQuote!.targets = [];
  expect(() => assessment(input, action)).toThrow(
    "engine_quote_contract_failed",
  );
  expect(() => chooseAiAction(input)).toThrow("engine_quote_contract_failed");
});

it.each([
  ["missing", undefined],
  ["unproven null", null],
  ["primitive", false],
  ["foreign", ["outside-root"]],
  ["self", [source]],
  ["duplicate", ["c3bp", "c3bp"]],
] as const)(
  "rejects %s current-receiver evidence at neutral reader/DTO/planner",
  (_name, value) => {
    const { input, action } = setup("rez", true);
    Object.assign(action.corpMaintenancePreparationQuote!, {
      currentReceiverIds: value,
    });
    expect(() => validateMaintenancePreparationQuote(action)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => chooseAiAction(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);

it.each(["run", "timing"] as const)(
  "rejects current receiver proof in an invalid %s window",
  (kind) => {
    const { input, action } = setup();
    if (kind === "run")
      Object.assign(action.corpMaintenancePreparationQuote!, { runId: 1 });
    else action.timingPoint = "runner_action.main";
    expect(() => validateMaintenancePreparationQuote(action)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => chooseAiAction(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);

it.each([
  ["missing", undefined],
  ["unproven", null],
  ["drifted credits", { clicks: 0, credits: 0 }],
  ["nonfinite", { clicks: 0, credits: Number.NaN }],
  ["extra field", { clicks: 0, credits: 1, futurePayment: 0 }],
] as const)(
  "rejects %s current-cost evidence even while the future quote is incomplete",
  (_name, value) => {
    const { input, action } = setup();
    Object.assign(action.corpMaintenancePreparationQuote!, {
      currentCost: value,
    });
    expect(() => validateMaintenancePreparationQuote(action)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => chooseAiAction(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);

it.each(modes)(
  "keeps hidden opposing identities unavailable for %s without asserting a current empty-target proof",
  (mode) => {
    const { state } = setup(mode),
      hidden = state.runner.rig.programs.slice(0, 2);
    expect(hidden).toHaveLength(2);
    for (const id of hidden) state.cardInstances[id]!.faceup = false;
    const other = structuredClone(state),
      first = other.cardInstances[hidden[0]!]!,
      second = other.cardInstances[hidden[1]!]!;
    [first.definitionId, second.definitionId] = [
      second.definitionId,
      first.definitionId,
    ];
    for (const s of [state, other])
      expect(validateGameState(s)).toMatchObject({ ok: true });
    const get = (s: GameState) => {
      const input = buildAiDecisionInput(s, "corp", fixture.actorContext),
        action = input.legalActions.find(
          (a) =>
            a.source === source &&
            a.type ===
              (mode === "install"
                ? "install_card"
                : mode === "rez"
                  ? "rez_card"
                  : "repair_card") &&
            a.payload?.serverId === "hq",
        )!;
      expect(action.corpMaintenancePreparationQuote).toMatchObject({
        currentReceiverIds: null,
        complete: false,
        reason: "unproven_runner_visibility",
      });
      expect(assessment(input, action)).toMatchObject({
        currentTargetsKnownEmpty: false,
        unknown: true,
        productive: false,
      });
      return action.corpMaintenancePreparationQuote;
    };
    expect(get(state)).toEqual(get(other));
  },
);
