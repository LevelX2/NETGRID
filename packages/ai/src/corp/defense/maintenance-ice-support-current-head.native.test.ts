import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import { maintenanceReceiverFunctions } from "../../../../engine/src/game/view/maintenance-receiver-functions";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import {
  maintenanceReceiverSupports,
  type MaintenanceReceiverSupport,
} from "./maintenance-current-head";
import {
  window,
  movement,
  apply,
  corpDeck,
} from "../../../../../tests/maintenance-window/switchyard/fixture";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/maintenance-current-head-311.json", import.meta.url),
    "utf8",
  ),
);
afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});

function state(active = false, clicks = 0): GameState {
  const s: GameState = structuredClone(fixture.state);
  s.corp.clicks = clicks;
  s.cardInstances.c411!.rezzed = active;
  s.cardInstances.c411!.faceup = active;
  return s;
}
function inspect(s: GameState, mutate?: (input: AiDecisionInput) => void) {
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  mutate?.(input);
  const action = input.legalActions.find(
    (a) => a.source === "c3v9" && ["rez_card", "repair_card"].includes(a.type),
  )!;
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: s.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((candidate) => candidate.actionId === action.actionId)!;
  return {
    input,
    action,
    candidate,
    assess: (supports: readonly MaintenanceReceiverSupport[] = []) =>
      assessMaintenancePreparation(input, candidate, [], undefined, supports)!,
  };
}
function receiverFact(input: AiDecisionInput) {
  const f = input.legalActions.find((a) => a.source === "c3v9")!
    .corpMaintenancePreparationQuote!.currentReceiverFunctions![0]!;
  if (f.kind !== "fort_ice_install_and_postpass_move")
    throw Error("Expected current native ICE support facts");
  return f;
}
function installSupport(p: ReturnType<typeof inspect>, actionId: string) {
  const action = p.input.legalActions.find((a) => a.actionId === actionId)!;
  return maintenanceReceiverSupports(p.input, {
    defenseNeeds: [
      {
        kind: "generic",
        phase: "install_ice",
        defenseId: "controlled-current-native-install-route",
        serverId: "hq",
        sourceCardInstanceId: action.source,
        sourceDefinitionIds: [
          p.input.playerView.own.gripOrHq.find(
            (c) => c.instanceId === action.source,
          )!.definitionId!,
        ],
        actionIds: [action.actionId],
        urgent: false,
        value: 1,
        evidenceCode: "controlled_current_owner_route_binding",
      },
    ],
    economyNeeds: [],
  });
}

it("completes the exact captured 311er turn through its native plan, step, route and Engine instead of leaving the inactive receiver function unknown", () => {
  const state: GameState = structuredClone(fixture.state);
  expect(hashState(state)).toBe("fnv1a:0665f5c8");
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  expect(receiverFact(input)).toMatchObject({
    cardInstanceId: "c411",
    definitionId: 652,
    active: false,
    installTargets: [],
    postPassTargetIceIds: [],
  });
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const chosen = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(chosen.type).toBe("end_turn");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: 311,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: chosen.actionId,
    clientKnownStateVersion: 311,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  expect(hashState(state)).toBe("fnv1a:0665f5c8");
});

it.each(["unrezzed", "active without current capacity", "maintenance"])(
  "defers only the current functionless head for %s while retaining unknown future protection",
  (scenario) => {
    const s = state(scenario !== "unrezzed");
    if (scenario === "maintenance") s.cardInstances.c411!.maintenance = true;
    const p = inspect(s);
    expect(receiverFact(p.input)).toMatchObject({
      installTargets: [],
      postPassTargetIceIds: [],
    });
    expect(p.assess().currentHead).toEqual({
      status: "deferred",
      reason: "receiver_current_function_has_no_prerequisites_or_bound_support",
    });
    expect(p.assess().futureAssessment).toMatchObject({
      unknown: true,
      parentPotential: { status: "unknown" },
    });
    const decision = chooseAiAction(p.input);
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.complete_turn");
    expect(
      p.input.legalActions.find((a) => a.actionId === decision.actionId)!.type,
    ).toBe("end_turn");
  },
);

it("retains a genuinely active marginal installation saving only for an exact admitted current installation, and applies its normal Engine cost", () => {
  const s = state(true, 1),
    p = inspect(s),
    f = receiverFact(p.input);
  expect(f.installTargets.length).toBeGreaterThan(0);
  const target = f.installTargets[0]!;
  expect(target).toMatchObject({
    creditsWithSource: 2,
    creditsWithoutSource: 3,
  });
  const install = p.input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === target.cardInstanceId &&
      a.payload?.serverId === "hq",
  )!;
  const supports = installSupport(p, install.actionId);
  expect(p.assess().currentHead.status).toBe("deferred");
  expect(p.assess(supports).currentHead).toMatchObject({
    status: "admitted",
    receiverIds: ["c411"],
  });
  for (const drift of [
    (v: MaintenanceReceiverSupport) => ({ ...v, stateVersion: 310 }),
    (v: MaintenanceReceiverSupport) => ({ ...v, serverId: "rd" }),
    (v: MaintenanceReceiverSupport) => ({ ...v, sourceCardInstanceId: "c411" }),
  ])
    expect(p.assess(supports.map(drift)).currentHead.status).toBe("deferred");
  const next = apply(s, install);
  expect(next.corp.credits).toBe(s.corp.credits - 2);
  expect(next.corp.clicks).toBe(0);
  expect(next.cardInstances.c411!.maintenance).not.toBe(true);
  const replay = replayEvents(s, next.eventLog.slice(s.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
});

it("does not spend the last installation credits or action twice when preparing access protection", () => {
  const s = state(true, 1);
  s.corp.credits = 2;
  const p = inspect(s),
    target = receiverFact(p.input).installTargets[0]!;
  const install = p.input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === target.cardInstanceId &&
      a.payload?.serverId === "hq",
  )!;
  expect(p.assess(installSupport(p, install.actionId)).currentHead.status).toBe(
    "deferred",
  );
  const repair = state(true, 1);
  repair.cardInstances.c3v9!.rezzed = true;
  repair.cardInstances.c3v9!.faceup = true;
  repair.cardInstances.c3v9!.maintenance = true;
  const r = inspect(repair),
    repairTarget = receiverFact(r.input).installTargets[0]!;
  const later = r.input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === repairTarget.cardInstanceId &&
      a.payload?.serverId === "hq",
  )!;
  expect(r.action.type).toBe("repair_card");
  expect(r.assess(installSupport(r, later.actionId)).currentHead.status).toBe(
    "deferred",
  );
});

it("uses the normal cost owner at the zero floor instead of claiming a saving on an empty fort", () => {
  const s = state(true, 1),
    hq = s.corp.servers.find((s) => s.id === "hq")!,
    rd = s.corp.servers.find((s) => s.id === "rd")!;
  for (const id of hq.ice) {
    rd.ice.push(id);
    s.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
  }
  hq.ice = [];
  const p = inspect(s);
  expect(receiverFact(p.input).installTargets).toEqual([]);
  expect(p.assess().currentHead.status).toBe("deferred");
});

it("leaves an additional unmodeled receiver mechanic unknown rather than treating its other functions as absent", () => {
  const original = implementations.cardImplementationForDefinitionId;
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((id) => {
    const implementation = original(id);
    return id === 652 && implementation
      ? { ...implementation, lifecycle: {} }
      : implementation;
  });
  const p = inspect(state());
  expect(
    p.action.corpMaintenancePreparationQuote!.currentReceiverFunctions,
  ).toMatchObject([{ kind: "unknown" }]);
  expect(p.assess().currentHead.status).toBe("unknown");
});

it.each([
  "source",
  "definition",
  "inactive",
  "install identity",
  "install price",
  "duplicate",
  "negative",
  "equal price",
  "window",
  "unknown field",
])("rejects %s drift in the closed current function facts", (drift) => {
  expect(() =>
    inspect(state(true, 1), (input) => {
      const f = receiverFact(input);
      if (drift === "source") f.cardInstanceId = "c3v9";
      if (drift === "definition") f.definitionId = 626;
      if (drift === "inactive") f.active = false;
      if (drift === "install identity")
        f.installTargets[0]!.cardInstanceId = "foreign";
      if (drift === "install price") f.installTargets[0]!.creditsWithSource = 1;
      if (drift === "duplicate")
        f.installTargets.push({ ...f.installTargets[0]! });
      if (drift === "negative") f.installTargets[0]!.creditsWithSource = -1;
      if (drift === "equal price")
        f.installTargets[0]!.creditsWithoutSource =
          f.installTargets[0]!.creditsWithSource;
      if (drift === "window") f.postPassTargetIceIds = ["c3x9"];
      if (drift === "unknown field")
        Object.assign(f, { freeInstallation: true });
    }).assess(),
  ).toThrow();
});

it("uses the same current post-pass owner and native Defense route, and retains the paid move after its source enters maintenance", () => {
  const f = window({ terminal: true });
  expect(
    maintenanceReceiverFunctions(
      f.state,
      f.targetId,
      [f.sourceId],
      getLegalActions(f.state, "corp"),
    ),
  ).toMatchObject([
    {
      active: true,
      kind: "fort_ice_install_and_postpass_move",
      installTargets: [],
      postPassTargetIceIds: [f.iceId],
    },
  ]);
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision.actionId).toBe(movement(f.state).actionId);
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const moved = apply(
    f.state,
    getLegalActions(f.state, "corp").find(
      (a) => a.actionId === decision.actionId,
    )!,
  );
  expect(moved.corp.credits).toBe(f.state.corp.credits - 2);
  expect(moved.cardInstances[f.sourceId]!.maintenance).toBe(true);
  expect(moved.run!.approachedIceId).toBe(f.iceId);
  expect(moved.corp.servers.find((s) => s.id === f.targetId)!.ice[0]).toBe(
    f.iceId,
  );
  expect(
    maintenanceReceiverFunctions(
      moved,
      f.targetId,
      [f.sourceId],
      getLegalActions(moved, "corp"),
    ),
  ).toMatchObject([
    {
      active: false,
      installTargets: [],
      postPassTargetIceIds: [],
    },
  ]);
  expect(
    getLegalActions(moved, "runner").some((a) => a.type === "jack_out"),
  ).toBe(true);
  const replay = replayEvents(
    f.initial,
    moved.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(moved));
});

it.each([
  "before run",
  "no passed ICE",
  "source maintenance",
  "source derezzed",
  "insufficient credits",
  "donor maintenance",
])(
  "keeps post-pass movement unavailable for %s through the actual rule owner",
  (scenario) => {
    const f = window({ terminal: true });
    if (scenario === "before run") f.state = f.initial;
    if (scenario === "no passed ICE") delete f.state.run!.lastPassedIceId;
    if (scenario === "source maintenance")
      f.state.cardInstances[f.sourceId]!.maintenance = true;
    if (scenario === "source derezzed")
      f.state.cardInstances[f.sourceId]!.rezzed = false;
    if (scenario === "insufficient credits") f.state.corp.credits = 1;
    if (scenario === "donor maintenance")
      f.state.cardInstances[f.iceId]!.maintenance = true;
    expect(
      maintenanceReceiverFunctions(
        f.state,
        f.targetId,
        [f.sourceId],
        getLegalActions(f.state, "corp"),
      )[0],
    ).toMatchObject({ postPassTargetIceIds: [] });
    expect(
      getLegalActions(f.state, "corp").some(
        (a) =>
          a.payload?.fortRunWindowAbility ===
          "move_rezzed_ice_from_other_fort_to_innermost",
      ),
    ).toBe(false);
  },
);

it("keeps current private function facts out of the opponent view and normal match offer", () => {
  const s = state(true, 1),
    p = inspect(s);
  expect(receiverFact(p.input).installTargets.length).toBeGreaterThan(0);
  for (const value of [
    getPlayerView(s, "runner"),
    buildMatchPlayerOffer(getPlayerView(s, "runner")),
  ]) {
    expect(JSON.stringify(value)).not.toContain(
      "fort_ice_install_and_postpass_move",
    );
    expect(JSON.stringify(value)).not.toContain("creditsWithoutSource");
  }
});
