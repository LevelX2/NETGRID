import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it, vi } from "vitest";
import type { AiDecisionInput, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  keepOnlyCorpHqCard,
  keepOnlyCorpHqCards,
  putCorpIceOnServer,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import { buildAiDecisionInputDto } from "../../input-dto";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import { validateMaintenancePreparationQuote } from "../../actions/maintenance-preparation-facts";

// Deliberately ineligible test catalog: no artificial support/scenario pass.
vi.mock("@netgrid/cards/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@netgrid/cards/server")>();
  return {
    ...actual,
    getCardSpecSupportSummary: (id: number) => {
      const e = actual.getCardSpecSupportSummary(id);
      return id === 626 && e
        ? { ...e, releaseEligibilityStatus: "ineligible" }
        : e;
    },
  };
});
afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});

function native(seed: string, runnerCredits = 9, rigCardId?: number) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards,
      { id: 626, quantity: 1 },
      { id: 538, quantity: 1 },
    ],
  };
  const runnerDeck = rigCardId
    ? {
        ...ONR_V1_1_2K_RUNNER_DECK,
        cards: [
          ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => c.id !== rigCardId),
          { id: rigCardId, quantity: 1 },
        ],
      }
    : ONR_V1_1_2K_RUNNER_DECK;
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 40;
  state.corp.clicks = 10;
  state.runner.credits = runnerCredits;
  const source = moveCorpCardToHq(state, 626),
    target = moveCorpCardToHq(state, 538);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      a.payload?.serverId === "new_remote",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === target,
  );
  keepOnlyCorpHqCard(state, source);
  // Initial native board has existing public central ICE. All C22 actions below are genuine Engine offers.
  for (const serverId of ["hq", "rd"] as const) {
    const ice = putCorpIceOnServer(state, serverId, 490);
    state.cardInstances[ice]!.rezzed = true;
    state.cardInstances[ice]!.faceup = true;
  }
  const initial = structuredClone(state);
  const input = (s: GameState) =>
    buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      decisionId: `${seed}:${s.stateVersion}`,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  return { state, source, target, initial, input };
}
function chosen(input: AiDecisionInput, expected: string) {
  const result = chooseAiAction(input),
    debug = result.decisionDebug!.planFirstDecision!;
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const action = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(action.type).toBe(expected);
  return action;
}
function applyChosen(state: GameState, action: LegalAction) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: action.expiresAtStateVersion,
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function replay(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
}
function assess(input: AiDecisionInput, action: LegalAction) {
  const c = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      [
        ...input.playerView.own.gripOrHq,
        ...input.playerView.servers.flatMap((s) => [...s.ice, ...s.root]),
      ]
        .filter((c) => c.known && c.definitionId !== undefined)
        .map((c) => [c.instanceId, c.definitionId!]),
    ),
  }).find((c) => c.actionId === action.actionId)!;
  return assessMaintenancePreparation(input, c, [])?.futureAssessment;
}

it("conditionally installs then re-quotes and actually rezzes access protection for valuable hosted income", () => {
  const f = native("c22-prepare");
  let state = f.state,
    input = f.input(state);
  const originalHash = hashState(state);
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "r1",
  )!;
  expect(install.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    currentCost: { clicks: 1, credits: 0 },
    remainingRezCredits: 1,
    corpCreditsAfterPreparation: state.corp.credits - 1,
    runnerCredits: 9,
    targets: [
      {
        cardInstanceId: f.target,
        protectedHostedCredits: 12,
        before: { totalCost: 8, canTrash: true },
        after: { totalCost: 11, canTrash: false },
      },
    ],
  });
  expect(assess(input, install)?.productive).toBe(true);
  expect(hashState(state)).toBe(originalHash);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
  ).not.toContain("corpMaintenancePreparationQuote");
  const beforeCredits = state.corp.credits,
    beforeClicks = state.corp.clicks;
  const selectedInstall = chosen(input, "install_card");
  expect(selectedInstall.actionId).toBe(install.actionId);
  state = applyChosen(state, selectedInstall);
  const root = state.corp.servers.find((fort) => fort.id === "r1")!.root;
  expect(root).toContain(f.source);
  expect(root).toContain(f.target);
  expect(state.cardInstances[f.source]!.rezzed).toBe(false);
  expect(state.corp.clicks).toBe(beforeClicks - 1);
  expect(state.corp.credits).toBe(beforeCredits);
  input = f.input(state);
  const rez = chosen(input, "rez_card");
  expect(rez.source).toBe(f.source);
  expect(rez.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    currentCost: { clicks: 0, credits: 1 },
    remainingRezCredits: 0,
    corpCreditsAfterPreparation: beforeCredits - 1,
  });
  state = applyChosen(state, rez);
  expect(state.corp.credits).toBe(beforeCredits - 1);
  expect(state.cardInstances[f.source]!.rezzed).toBe(true);
  expect(state.corp.clicks).toBe(beforeClicks - 1);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  if (state.pendingChoice) {
    const choice = state.pendingChoice,
      option = choice.options.find(
        (o) => o.value === f.target || o.id === f.target,
      );
    if (!option) throw Error("target access order unavailable");
    state = applyChoice(state, choice.side, option.id);
  }
  state = apply(state, "runner", (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(f.target);
  input = f.input(state);
  const activationDecision = chooseAiAction(input),
    active = input.legalActions.find(
      (a) => a.actionId === activationDecision.actionId,
    )!;
  expect(activationDecision.fallbackUsed).toBe(false);
  expect(activationDecision.timeoutUsed).toBe(false);
  expect(
    activationDecision.decisionDebug!.planFirstDecision!.route,
  ).toMatchObject({
    actionId: active.actionId,
    stateVersion: state.stateVersion,
  });
  expect(
    activationDecision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.ambush_and_bluff");
  expect(active.type).toBe("enter_maintenance");
  expect(active.source).toBe(f.source);
  const targetBits = state.cardInstances[f.target]!.counters?.bit;
  state = applyChosen(state, active);
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  expect(state.cardInstances[f.target]!.counters?.bit).toBe(targetBits);
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(false);
  for (let n = 0; state.run && n < 12; n++)
    state = apply(state, "runner", (a) =>
      ["decline_trash", "access_card", "continue_run"].includes(a.type),
    );
  expect(state.run).toBeUndefined();
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice)
    state = applyChoice(
      state,
      state.pendingChoice.side,
      state.pendingChoice.options[0]!.id,
    );
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  replay(f.initial, state);
  // Independent native repair snapshot derived from the genuine paid use above.
  // Its empty HQ removes a genuinely superior newly drawn ICE alternative.
  keepOnlyCorpHqCards(state, []);
  resetResidentPlanPortfolioMemory();
  const repairInitial = structuredClone(state);
  input = f.input(state);
  const repair = chosen(input, "repair_card"),
    repairCredits = state.corp.credits,
    repairClicks = state.corp.clicks;
  expect(repair.source).toBe(f.source);
  expect(repair.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    currentCost: { clicks: 1, credits: 2 },
    remainingRezCredits: 0,
  });
  state = applyChosen(state, repair);
  expect(state.corp.credits).toBe(repairCredits - 2);
  expect(state.corp.clicks).toBe(repairClicks - 1);
  expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
  replay(repairInitial, state);
});

it.each([7, 20])(
  "does not buy conditional protection without a new visible trash denial at Runner cash=%s",
  (cash) => {
    const f = native(`c22-prepare-pass-${cash}`, cash),
      input = f.input(f.state),
      install = input.legalActions.find(
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === "r1",
      )!;
    expect(assess(input, install)).toMatchObject({
      productive: false,
      evidenceCode: expect.stringContaining("conditional_no_new_trash_denial"),
    });
    const result = chooseAiAction(input),
      action = input.legalActions.find((a) => a.actionId === result.actionId)!;
    expect(action.source).not.toBe(f.source);
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
  },
);

it.each([
  [
    "action",
    (a: any) => {
      a.corpMaintenancePreparationQuote.actionId = "other";
    },
    true,
  ],
  [
    "source",
    (a: any) => {
      a.corpMaintenancePreparationQuote.sourceCardInstanceId = "other";
    },
    true,
  ],
  [
    "definition",
    (a: any) => {
      a.corpMaintenancePreparationQuote.sourceDefinitionId = 624;
    },
    false,
  ],
  [
    "version",
    (a: any) => {
      a.corpMaintenancePreparationQuote.stateVersion--;
    },
    true,
  ],
  [
    "fort",
    (a: any) => {
      a.corpMaintenancePreparationQuote.targetServerId = "hq";
    },
    true,
  ],
  [
    "root order",
    (a: any) => {
      a.corpMaintenancePreparationQuote.rootOrder.push(a.source);
    },
    false,
  ],
  [
    "run",
    (a: any) => {
      a.corpMaintenancePreparationQuote.runId = 99;
    },
    true,
  ],
  [
    "current cost",
    (a: any) => {
      a.corpMaintenancePreparationQuote.currentCost.credits++;
    },
    true,
  ],
  [
    "balance",
    (a: any) => {
      a.corpMaintenancePreparationQuote.corpCreditsAfterPreparation++;
    },
    false,
  ],
  [
    "nested cost",
    (a: any) => {
      a.corpMaintenancePreparationQuote.currentCost.agendaPoints = 1;
    },
    true,
  ],
  [
    "nested price",
    (a: any) => {
      a.corpMaintenancePreparationQuote.targets[0].after.futureTax = 1;
    },
    true,
  ],
  [
    "price arithmetic",
    (a: any) => {
      a.corpMaintenancePreparationQuote.targets[0].after.totalCost++;
    },
    true,
  ],
  [
    "payability",
    (a: any) => {
      a.corpMaintenancePreparationQuote.targets[0].after.canTrash = true;
    },
    false,
  ],
  [
    "target",
    (a: any) => {
      a.corpMaintenancePreparationQuote.targets[0].definitionId = 574;
    },
    false,
  ],
  [
    "null target",
    (a: any) => {
      a.corpMaintenancePreparationQuote.targets[0] = null;
    },
    true,
  ],
  [
    "repair cost",
    (a: any) => {
      a.corpMaintenancePreparationQuote.repairCost.credits = NaN;
    },
    true,
  ],
  [
    "extra frame",
    (a: any) => {
      a.corpMaintenancePreparationQuote.futureActionId = "invented";
    },
    true,
  ],
] as const)(
  "rejects native preparation drift without replacement: %s",
  (_name, mutate, dto) => {
    const f = native("c22-preparation-drift"),
      input = f.input(f.state),
      action = input.legalActions.find(
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === "r1",
      )!;
    expect(assess(input, action)?.productive).toBe(true);
    if (dto) expect(() => buildAiDecisionInputDto(input)).not.toThrow();
    mutate(action);
    expect(() => assess(input, action)).toThrow();
    if (dto) expect(() => buildAiDecisionInputDto(input)).toThrow();
  },
);

it("keeps no-target/unfunded scope explicit and evaluates the one fixed ICE family without accepting a missing fact", () => {
  const f = native("c22-preparation-scope"),
    input = f.input(f.state),
    empty = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "new_remote",
    )!;
  expect(validateMaintenancePreparationQuote(empty)).toMatchObject({
    complete: true,
    targets: [],
  });
  expect(assess(input, empty)?.productive).toBe(false);
  const poor = structuredClone(f.state);
  poor.corp.credits = 0;
  const poorInput = f.input(poor),
    poorOffer = poorInput.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "r1",
    )!;
  expect(poorOffer.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "preparation_not_funded",
  });
  expect(assess(poorInput, poorOffer)).toMatchObject({
    productive: false,
    unknown: true,
  });
  const withIce = structuredClone(f.state);
  putCorpIceOnServer(withIce, "r1", 490);
  const iceInput = f.input(withIce),
    iceOffer = iceInput.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "r1",
    )!;
  expect(iceOffer.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    projectionScope: "conditional_access_prices_and_static_entry_facts",
    entryStatus: "not_evaluated",
  });
  expect(assess(iceInput, iceOffer)).toMatchObject({
    productive: true,
    unknown: false,
    currentSetupRejected: false,
    entryBudget: {
      complete: true,
      profiles: [{ kind: "current" }, { kind: "fixed_rez" }],
    },
    evidenceCode: expect.stringContaining("conditional_valuable_access_denial"),
  });
  const missing = structuredClone(input);
  delete missing.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === "r1",
  )!.corpMaintenancePreparationQuote;
  expect(() => chooseAiAction(missing)).toThrow();
});

it("checks genuine concealed Runner metadata before classifying future payment or background definitions", () => {
  const f = native("c22-preparation-hidden", 9, 186);
  let state = toRunnerTurnFromCorpMain(f.state);
  const hidden = moveRunnerCardToGrip(state, 186);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === hidden,
  );
  expect(state.cardInstances[hidden]!.faceup).toBe(false);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice)
    state = applyChoice(
      state,
      state.pendingChoice.side,
      state.pendingChoice.options[0]!.id,
    );
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const offer = (s: GameState) =>
    getLegalActions(s, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "r1",
    )!;
  const before = hashState(state),
    original = offer(state).corpMaintenancePreparationQuote;
  expect(original).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  expect(hashState(state)).toBe(before);
  const different = structuredClone(state);
  different.cardInstances[hidden]!.definitionId = 190;
  expect(offer(different).corpMaintenancePreparationQuote).toEqual(original);
  for (const id of [...different.runner.grip, ...different.runner.stack])
    different.cardInstances[id]!.definitionId = 190;
  expect(offer(different).corpMaintenancePreparationQuote).toEqual(original);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(different, "corp"))),
  ).not.toContain("corpMaintenancePreparationQuote");
});

it("does not certify an additional nested background lifecycle or source contribution field", () => {
  const f = native("c22-preparation-background"),
    original = implementations.cardImplementationForDefinitionId;
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((id) => {
    const impl = original(id);
    if (id !== 538 || !impl) return impl;
    return {
      ...impl,
      lifecycle: {
        ...impl.lifecycle,
        on_rez: impl.lifecycle!.on_rez!.map((e) =>
          Object.assign({}, e, { onForeignRez: true }),
        ),
      },
    };
  });
  const offered = () =>
    getLegalActions(f.state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "r1",
    )!;
  expect(offered().corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unmodeled_background_transition",
  });
  vi.restoreAllMocks();
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((id) => {
    const impl = original(id);
    if (id !== 626 || !impl) return impl;
    if (!impl.maintenance?.accessProtection) throw new Error("Generic access-protection contract missing in fixture");
    return {
      ...impl,
      maintenance: {
        ...impl.maintenance!,
        accessProtection: {
          ...impl.maintenance!.accessProtection,
          contribution: Object.assign(
            {},
            impl.maintenance!.accessProtection.contribution,
            { derivedAmount: true },
          ),
        },
      },
    };
  });
  expect(offered().corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unsupported_maintenance_contract",
  });
});
