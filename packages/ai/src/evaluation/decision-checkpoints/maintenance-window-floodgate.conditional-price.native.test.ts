import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "../../corp/defense/maintenance-preparation";
import {
  applyMaintenancePreparationFacts,
  validateMaintenancePreparationQuote,
} from "../../actions/maintenance-preparation-facts";
import * as registry from "../../../../engine/src/card-implementations/registry";
import * as contributions from "../../plans/corp-action-disposition-contributors";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { boundCurrentStepProjection } from "../../plans/turn-projection";
import {
  apply,
  applyChoice,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

const f = JSON.parse(
  readFileSync(
    new URL("./fixtures/floodgate-conditional-price-245.json", import.meta.url),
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
const source = "c3va",
  receiver = "c3k5";
function input(state: GameState) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return buildAiDecisionInput(state, "corp", f.actorContext);
}
function prepared(state = structuredClone(f.state)) {
  const actor = input(state),
    action = actor.legalActions.find((a) => a.actionId === "cp.c3va.hq.c3va")!;
  expect(action).toBeDefined();
  const candidate = buildActionSemanticCandidates({
    legalActions: actor.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      actor.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
  const preparation = assessMaintenancePreparation(actor, candidate, [])!;
  return {
    state,
    actor,
    action,
    currentHead: preparation.currentHead,
    assessment: preparation.futureAssessment,
  };
}
function candidateFor(
  actor: ReturnType<typeof buildAiDecisionInput>,
  action: LegalAction,
) {
  return buildActionSemanticCandidates({
    legalActions: actor.legalActions,
    observerSide: "corp",
    stateVersion: actor.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      actor.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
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

it("quotes the controlled model's access prices and preserves the owners of its two entry profiles", () => {
  const { state, actor, action, assessment } = prepared();
  expect(state.corp.credits).toBe(26);
  expect(state.corp.clicks).toBe(0);
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toEqual([
    "c2q5",
    "c2p1",
  ]);
  expect(state.cardInstances.c2q5).toMatchObject({
    definitionId: 441,
    rezzed: true,
  });
  expect(state.cardInstances.c2p1).toMatchObject({
    definitionId: 436,
    rezzed: false,
  });
  expect(actor.legalActions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: "rez_card",
        source,
        costs: [{ credits: 1 }],
      }),
      expect.objectContaining({
        type: "rez_card",
        source: receiver,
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
  expect(action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    projectionScope: "conditional_access_prices_and_static_entry_facts",
    entryStatus: "not_evaluated",
    currentReceiverIds: [receiver],
    currentCost: { clicks: 0, credits: 1 },
    runnerCredits: 11,
    targets: [
      {
        cardInstanceId: receiver,
        before: { totalCost: 4, canTrash: true },
        after: { totalCost: 7, canTrash: true },
      },
    ],
  });
  expect(assessment).toMatchObject({
    productive: false,
    unknown: false,
    conditionalPriceKnown: true,
    entryStatus: "conditional_model_evaluated",
    currentSetupRejected: true,
    currentTargetsKnownEmpty: false,
    conditionalDenial: { status: "not_valued" },
  });
  // Observation only: the existing aggregator's result is passed through unchanged.
  const original = contributions.collectCorpActionDispositions,
    observed: unknown[] = [];
  vi.spyOn(contributions, "collectCorpActionDispositions").mockImplementation(
    (...args) => {
      const result = original(...args);
      observed.push(...result);
      return result;
    },
  );
  expect(action.corpMaintenancePreparationQuote).toMatchObject({
    entryFacts: {
      complete: true,
      profiles: [{ kind: "current" }, { kind: "fixed_rez" }],
    },
  });
  expect(candidateFor(actor, action)).toMatchObject({
    primaryProjectionStatus: "projected",
    costProfile: { costKnownStatus: "known", creditCost: 1, clickCost: 0 },
  });
  expect(chooseAiAction(actor).fallbackUsed).toBe(false);
  expect(observed).toContainEqual(
    expect.objectContaining({
      actionId: action.actionId,
      ownerModuleId: "corp.defend_servers",
      disposition: "explicitly_nonproductive",
      evidenceCode: expect.stringContaining(
        "corp_maintenance_current_head:receiver_current_function_has_no_prerequisites_or_bound_support",
      ),
    }),
  );
  for (const id of ["cp.c3k5.hq.c3k5", "cp.c3bp.r1.c3bp"])
    expect(observed).toContainEqual(
      expect.objectContaining({
        actionId: id,
        ownerModuleId: "corp.economy",
        disposition: "explicitly_nonproductive",
      }),
    );
  expect(state.corp.credits).toBe(26);
  expect(state.cardInstances[source]!.rezzed).toBe(false);
  expect(state.cardInstances[receiver]!.rezzed).toBe(false);
});

it("does not turn an initial price denial into positive protection when entry leaves both prices unpayable", () => {
  const state = structuredClone(f.state);
  state.runner.credits = 5;
  const p = prepared(state);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryStatus: "not_evaluated",
    targets: [
      {
        before: { totalCost: 4, canTrash: true },
        after: { totalCost: 7, canTrash: false },
      },
    ],
  });
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: false,
    conditionalPriceKnown: true,
    currentSetupRejected: true,
    evidenceCode: expect.stringContaining(
      "conditional_no_new_trash_denial_after_entry",
    ),
    conditionalDenial: { status: "not_valued" },
  });
  expect(chooseAiAction(p.actor).actionId).not.toBe(p.action.actionId);
});

it.each([false, true])(
  "keeps receiver rez state=%s and both-payable comparison distinct from entry",
  (rezzed) => {
    const state = structuredClone(f.state);
    state.cardInstances[receiver]!.rezzed = rezzed;
    state.cardInstances[receiver]!.faceup = rezzed;
    state.runner.credits = 20;
    const p = prepared(state);
    expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
      complete: true,
      currentReceiverIds: [receiver],
      entryStatus: "not_evaluated",
    });
    expect(p.assessment).toMatchObject({
      unknown: false,
      currentTargetsKnownEmpty: false,
      currentSetupRejected: true,
      productive: false,
    });
    expect(
      p.actor.legalActions.some((a) => a.actionId === "cp.c3k5.hq.c3k5"),
    ).toBe(!rezzed);
    expect(p.assessment.entryBudget).toMatchObject({
      complete: true,
      profiles: [{ kind: "current" }, { kind: "fixed_rez" }],
    });
    expect(chooseAiAction(p.actor).actionId).not.toBe(p.action.actionId);
  },
);

function addSecondReceiver(state: GameState, rezzed: boolean) {
  const id = "c3bp";
  for (const fort of state.corp.servers)
    fort.root = fort.root.filter((c) => c !== id);
  state.corp.servers.find((s) => s.id === "hq")!.root.push(id);
  const card = state.cardInstances[id]!;
  card.zone = { side: "corp", zone: "serverRoot", serverId: "hq" };
  card.rezzed = rezzed;
  card.faceup = rezzed;
  if (rezzed) card.counters = { bit: 12 };
}
it.each([9, 11])(
  "evaluates the full current receiver set at cash=%s, not just the first receiver",
  (cash) => {
    const state = structuredClone(f.state);
    addSecondReceiver(state, false);
    state.runner.credits = cash;
    const p = prepared(state);
    expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
      complete: true,
      currentReceiverIds: [receiver, "c3bp"],
      targets: [
        {
          cardInstanceId: receiver,
          before: { totalCost: 4 },
          after: { totalCost: 7 },
        },
        {
          cardInstanceId: "c3bp",
          before: { totalCost: 8, canTrash: true },
          after: { totalCost: 11, canTrash: cash === 11 },
        },
      ],
    });
    expect(p.assessment).toMatchObject({
      productive: false,
      unknown: cash === 9,
      currentSetupRejected: cash === 11,
    });
  },
);

it("retains the supported positive ICE-free conditional income control and pays the actual original rez offer", () => {
  const state = structuredClone(f.state);
  addSecondReceiver(state, true);
  state.runner.credits = 9;
  const fort = state.corp.servers.find((s) => s.id === "hq")!;
  for (const id of fort.ice) {
    state.corpDevelopment.continuouslyInstalledCardIds =
      state.corpDevelopment.continuouslyInstalledCardIds.filter(
        (cardId) => cardId !== id,
      );
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    state.cardInstances[id]!.rezzed = false;
    state.cardInstances[id]!.faceup = false;
  }
  fort.ice = [];
  const p = prepared(state);
  expect(p.assessment).toMatchObject({
    productive: true,
    unknown: false,
    conditionalPriceKnown: true,
    entryStatus: "conditional_model_evaluated",
    currentSetupRejected: false,
  });
  const decision = chooseAiAction(p.actor),
    plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision.actionId).toBe(p.action.actionId);
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: p.action.actionId,
    stateVersion: 245,
    stepId: plan.selectedStep!.stepId,
  });
  const after = execute(state, p.action);
  expect(after.corp.credits).toBe(25);
  expect(after.cardInstances[source]!.rezzed).toBe(true);
});

it("checks both conditional 4/7 prices against actual access/trash branches on a separate matching-access control, without proving original ICE entry", () => {
  let state = structuredClone(f.state);
  const fort = state.corp.servers.find((s) => s.id === "hq")!;
  for (const id of fort.ice) {
    state.corpDevelopment.continuouslyInstalledCardIds =
      state.corpDevelopment.continuouslyInstalledCardIds.filter(
        (cardId) => cardId !== id,
      );
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.cardInstances[id]!.rezzed = false;
    state.cardInstances[id]!.faceup = false;
  }
  fort.ice = [];
  // Separate matching-access control: avoid an unrelated optional unrezzed
  // root activation window. This is not a claim about original HQ entry.
  state.cardInstances[receiver]!.rezzed = true;
  state.cardInstances[receiver]!.faceup = true;
  const initial = structuredClone(state),
    p = prepared(state),
    q = p.action.corpMaintenancePreparationQuote!;
  expect(q).toMatchObject({
    complete: true,
    entryStatus: "not_evaluated",
    targets: [{ before: { totalCost: 4 }, after: { totalCost: 7 } }],
  });
  state = execute(state, p.action); // Allowed manual rule control, not an AI-use claim.
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(state.timingPoint).toBe("run.jack_out_window");
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.timingPoint).toBe("run.movement_rez_window");
  state = apply(
    state,
    "corp",
    (a) => a.type === "decline_rez" && a.payload?.runRootRezPass === true,
  );
  if (state.pendingChoice) {
    const choice = state.pendingChoice,
      option = choice.options.find(
        (o) => o.value === receiver || o.id === receiver,
      );
    if (!option) throw Error("Matching native root access option is absent");
    state = applyChoice(state, choice.side, option.id);
  }
  state = apply(state, "runner", (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(source);
  state = apply(state, "runner", (a) => a.type === "decline_trash");
  state = apply(state, "runner", (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(receiver);
  expect(state.runner.credits).toBe(11);
  for (const enter of [false, true]) {
    let branch = structuredClone(state);
    branch = apply(
      branch,
      "corp",
      (a) =>
        a.type === (enter ? "enter_maintenance" : "decline_maintenance") &&
        a.source === source,
    );
    const trash = getLegalActions(branch, "runner").find(
      (a) => a.type === "trash_accessed_card",
    )!;
    expect(trash.costs).toEqual([{ credits: enter ? 7 : 4 }]);
    branch = apply(branch, "runner", (a) => a.actionId === trash.actionId);
    expect(branch.runner.credits).toBe(enter ? 4 : 7);
    expect(branch.cardInstances[source]!.maintenance === true).toBe(enter);
    const replay = replayEvents(
      initial,
      branch.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(branch));
  }
});

it("certifies only the real current primitive repair/cost when conditional payment remains unresolved", () => {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const v = original(id);
      return id === 283 && v?.restrictedHostedCreditSource
        ? {
            ...v,
            restrictedHostedCreditSource: {
              ...v.restrictedHostedCreditSource,
              usableFor: ["trash_upgrades"],
            },
          }
        : v;
    },
  );
  const state = structuredClone(f.state);
  state.corp.clicks = 1;
  state.cardInstances[source]!.maintenance = true;
  const actor = input(state),
    action = actor.legalActions.find(
      (a) => a.type === "repair_card" && a.source === source,
    )!;
  expect(action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "runner_payment_projection_required",
    currentCost: { clicks: 1, credits: 2 },
  });
  const c = candidateFor(actor, action);
  expect(c).toMatchObject({
    primaryProjectionStatus: "projected",
    semanticActionType: "card_state.repair",
    projectionIssues: [],
  });
  expect(boundCurrentStepProjection(actor, c)).toMatchObject({
    liquidCreditCost: 2,
    boundaryKind: "engine_continuation",
  });
  const after = execute(state, action);
  expect(after.corp.credits).toBe(24);
  expect(after.corp.clicks).toBe(0);
  expect(after.cardInstances[source]!.maintenance).toBeUndefined();
  expect(after.cardInstances[source]!.rezzed).toBe(false);
});

it("preserves independent repair projection failures even with a complete conditional price", () => {
  const state = structuredClone(f.state);
  state.corp.clicks = 1;
  state.cardInstances[source]!.maintenance = true;
  const actor = input(state),
    action = actor.legalActions.find(
      (a) => a.type === "repair_card" && a.source === source,
    )!;
  expect(action.corpMaintenancePreparationQuote?.complete).toBe(true);
  const c = candidateFor(actor, action);
  expect(c.primaryProjectionStatus).toBe("projected");
  const unresolved = {
    ...c,
    primaryProjectionStatus: "schema_gap" as const,
    projectionIssues: ["ability_unresolved" as const],
  };
  expect(applyMaintenancePreparationFacts(unresolved, action)).toMatchObject({
    primaryProjectionStatus: "schema_gap",
    projectionIssues: ["ability_unresolved"],
  });
  const blocked = { ...c, primaryProjectionStatus: "blocked" as const };
  expect(
    applyMaintenancePreparationFacts(blocked, action).primaryProjectionStatus,
  ).toBe("blocked");
});

it.each(["fort window", "breaker", "trash payment"] as const)(
  "keeps an unclassified %s variant unresolved",
  (kind) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const v = original(id);
        if (kind === "fort window" && id === 576 && v?.fortRunWindows)
          return {
            ...v,
            fortRunWindows: v.fortRunWindows.map((w) => ({
              ...w,
              extraDynamicTrigger: true,
            })),
          };
        if (kind === "breaker" && id === 153 && v?.icebreakerAbilities)
          return {
            ...v,
            icebreakerAbilities: v.icebreakerAbilities.map((a) => ({
              ...a,
              extraPayment: true,
            })),
          };
        if (
          kind === "trash payment" &&
          id === 283 &&
          v?.restrictedHostedCreditSource
        )
          return {
            ...v,
            restrictedHostedCreditSource: {
              ...v.restrictedHostedCreditSource,
              usableFor: ["trash_upgrades"],
            },
          };
        return v;
      },
    );
    const p = prepared();
    expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
      complete: false,
      entryStatus: "not_evaluated",
      currentReceiverIds: [receiver],
    });
    expect(p.assessment).toMatchObject({
      productive: false,
      unknown: true,
      conditionalPriceKnown: false,
      currentSetupRejected: false,
    });
    if (kind === "fort window") {
      expect(() => chooseAiAction(p.actor)).toThrow(
        "missing_plan_module_coverage",
      );
    } else {
      expect(p.currentHead.status).toBe("deferred");
      expect(p.state.corp.clicks).toBe(0);
      const decision = chooseAiAction(p.actor);
      const plan = decision.decisionDebug!.planFirstDecision!;
      const selected = p.actor.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(selected).toMatchObject({ actionId: "c9", type: "end_turn" });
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
  },
);

it("keeps concealed opposing identities and hands outside conditional payment proof", () => {
  const state = structuredClone(f.state),
    hidden = state.runner.rig.programs.slice(0, 2);
  for (const id of hidden) state.cardInstances[id]!.faceup = false;
  const other = structuredClone(state),
    a = other.cardInstances[hidden[0]!]!,
    b = other.cardInstances[hidden[1]!]!;
  [a.definitionId, b.definitionId] = [b.definitionId, a.definitionId];
  const first = prepared(state),
    second = prepared(other);
  expect(first.action.corpMaintenancePreparationQuote).toEqual(
    second.action.corpMaintenancePreparationQuote,
  );
  expect(first.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
    currentReceiverIds: null,
    entryStatus: "not_evaluated",
  });
  expect(first.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
    conditionalPriceKnown: false,
  });
});

it("keeps the full conditional price and public-Rig receipt out of normal Corp and Runner offers", () => {
  const p = prepared();
  expect(
    buildAiDecisionInputDto(p.actor).legalActions.find(
      (a) => a.actionId === p.action.actionId,
    )?.corpMaintenancePreparationQuote,
  ).toMatchObject({
    complete: true,
    entryStatus: "not_evaluated",
    runnerRigSnapshot: expect.any(Array),
  });
  for (const side of ["corp", "runner"] as const) {
    const offer = JSON.stringify(
      buildMatchPlayerOffer(getPlayerView(p.state, side)),
    );
    expect(offer).not.toContain("corpMaintenancePreparationQuote");
    expect(offer).not.toContain("runnerRigSnapshot");
    expect(offer).not.toContain(
      "conditional_access_prices_and_static_entry_facts",
    );
  }
  const opaqueRoot = getPlayerView(p.state, "runner").servers.find(
    (s) => s.id === "hq",
  )!.root;
  expect(opaqueRoot).toHaveLength(2);
  expect(
    opaqueRoot.every((c) => c.known === false && c.definitionId === undefined),
  ).toBe(true);
});

it.each(["entry", "scope", "target omission", "future action"] as const)(
  "rejects %s drift without promoting a conditional price into reachability",
  (kind) => {
    const p = prepared(),
      q = p.action.corpMaintenancePreparationQuote!;
    if (kind === "entry") Object.assign(q, { entryStatus: "reachable" });
    if (kind === "scope") Object.assign(q, { projectionScope: "full_run" });
    if (kind === "target omission") Object.assign(q, { targets: [] });
    if (kind === "future action")
      Object.assign(q, { futureActionId: "invented" });
    expect(() => validateMaintenancePreparationQuote(p.action)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => buildAiDecisionInputDto(p.actor)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => chooseAiAction(p.actor)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);

it.each(["missing", "nested", "duplicate"] as const)(
  "rejects %s cash-proof Rig metadata at reader/DTO/planner",
  (kind) => {
    const p = prepared(),
      q = p.action.corpMaintenancePreparationQuote!;
    if (!q.complete) throw Error("Native cash-only quote missing");
    if (kind === "missing") Reflect.deleteProperty(q, "runnerRigSnapshot");
    if (kind === "nested")
      Object.assign(q.runnerRigSnapshot[0]!, { futureCash: 1 });
    if (kind === "duplicate")
      q.runnerRigSnapshot.push(structuredClone(q.runnerRigSnapshot[0]!));
    expect(() => validateMaintenancePreparationQuote(p.action)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => buildAiDecisionInputDto(p.actor)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => chooseAiAction(p.actor)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);

it.each(["missing identity", "definition", "view identity"] as const)(
  "binds the cash-proof to actual public Rig identities: %s",
  (kind) => {
    const p = prepared(),
      q = p.action.corpMaintenancePreparationQuote!;
    if (!q.complete) throw Error("Native cash-only quote missing");
    if (kind === "missing identity") q.runnerRigSnapshot.pop();
    if (kind === "definition") q.runnerRigSnapshot[0]!.definitionId = 186;
    if (kind === "view identity")
      p.actor.playerView.opponent.rig![0]!.instanceId = "unbound-public-rig";
    expect(() =>
      assessMaintenancePreparation(
        p.actor,
        candidateFor(p.actor, p.action),
        [],
      ),
    ).toThrow("engine_quote_contract_failed");
    expect(() => chooseAiAction(p.actor)).toThrow(
      "engine_quote_contract_failed",
    );
  },
);
