import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it, vi } from "vitest";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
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
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { readMaintenanceAccessQuote } from "./maintenance-access-quote";
import { buildAiDecisionInputDto } from "../../input-dto";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { visibleMaintenanceAccessQuote } from "../../../../engine/src/game/view/visible-maintenance-access-quote";
import * as implementations from "../../../../engine/src/card-implementations/registry";

// Explicit test-catalog bootstrap, not scenario evidence or a support promotion.
// Only catalog release eligibility is withheld. Engine/CardSpec/mechanics,
// LegalActions, quotes and the full productive planner remain real.
vi.mock("@netgrid/cards/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@netgrid/cards/server")>();
  return {
    ...actual,
    getCardSpecSupportSummary: (id: number) => {
      const evidence = actual.getCardSpecSupportSummary(id);
      return id === 626 && evidence
        ? { ...evidence, releaseEligibilityStatus: "ineligible" }
        : evidence;
    },
  };
});

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});

function native(seed: string, cash: number, rigCardId?: number) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards.filter((c) => c.id !== 574),
      { id: 626, quantity: 1 },
      { id: 574, quantity: 1 },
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
  state.corp.credits = 30;
  state.corp.clicks = 8;
  state.runner.credits = cash;
  const source = moveCorpCardToHq(state, 626),
    target = moveCorpCardToHq(state, 574);
  const initial = structuredClone(state);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === target &&
      a.payload?.serverId === "new_remote",
  );
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === source &&
      a.payload?.serverId === "r1",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === source,
  );
  state = toRunnerTurnFromCorpMain(state);
  const rigCard = rigCardId
    ? moveRunnerCardToGrip(state, rigCardId)
    : undefined;
  if (rigCard)
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.payload?.cardId === rigCard,
    );
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = apply(state, "runner", (a) => a.type === "access_card");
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
  return { state, source, target, initial, input, rigCard };
}

function decide(
  input: AiDecisionInput,
  expected: "enter_maintenance" | "decline_maintenance",
) {
  expect(
    input.legalActions.find((a) => a.type === "enter_maintenance")!.payload,
  ).toMatchObject({
    breachId: input.playerView.run!.breach!.breachId,
    accessIndex: input.playerView.run!.breach!.currentIndex,
  });
  const result = chooseAiAction(input),
    debug = result.decisionDebug!.planFirstDecision!;
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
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
function replay(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
}

it("uses the exact native maintenance action through Ambush only when it newly denies the current affordable trash", () => {
  const f = native("c22-active-denial", 6),
    before = hashState(f.state),
    input = f.input(f.state),
    chosen = decide(input, "enter_maintenance");
  expect(hashState(f.state)).toBe(before);
  expect(readMaintenanceAccessQuote(input, chosen)).toMatchObject({
    complete: true,
    before: {
      baseCost: 4,
      sourceContribution: 1,
      totalCost: 5,
      canTrash: true,
    },
    after: {
      baseCost: 4,
      sourceContribution: 4,
      totalCost: 8,
      canTrash: false,
    },
    repairCost: { clicks: 1, credits: 2 },
  });
  expect(createRuntimeCardsById()["626"]!.statuses.ai_supported).toBe(false);
  expect(createRuntimeCardsById()["626"]!.statuses.human_playable).toBe(false);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("corpMaintenanceAccessQuote");
  const applied = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "corp",
    actionId: chosen.actionId,
    clientKnownStateVersion: input.playerView.stateVersion,
  });
  if (!applied.ok) throw Error(applied.error.message);
  let state = applied.state;
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  expect(JSON.stringify(state.eventLog.at(-1)!.publicPayload)).not.toContain(
    "corpMaintenanceAccessQuote",
  );
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(false);
  state = apply(state, "runner", (a) => a.type === "decline_trash");
  expect(state.runner.credits).toBe(6);
  replay(f.initial, state);
});

it.each([4, 20])(
  "declines a maintenance investment without new visible denial when Runner cash=%s",
  (cash) => {
    const f = native(`c22-active-no-denial-${cash}`, cash),
      input = f.input(f.state),
      chosen = decide(input, "decline_maintenance");
    const applied = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: chosen.actionId,
      clientKnownStateVersion: input.playerView.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    let state = applied.state;
    expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
    if (cash === 20) {
      state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
      expect(state.runner.credits).toBe(15);
    } else state = apply(state, "runner", (a) => a.type === "decline_trash");
    replay(f.initial, state);
  },
);

it.each([
  [
    "source",
    (a: any) => {
      a.corpMaintenanceAccessQuote.sourceCardInstanceId = "other";
    },
  ],
  [
    "target",
    (a: any) => {
      a.corpMaintenanceAccessQuote.targetCardInstanceId = "other";
    },
  ],
  [
    "version",
    (a: any) => {
      a.corpMaintenanceAccessQuote.stateVersion--;
    },
  ],
  [
    "action",
    (a: any) => {
      a.corpMaintenanceAccessQuote.actionId = "other";
    },
  ],
  [
    "fort",
    (a: any) => {
      a.corpMaintenanceAccessQuote.serverId = "hq";
    },
  ],
  [
    "access",
    (a: any) => {
      a.corpMaintenanceAccessQuote.accessId = "other";
    },
  ],
  [
    "run",
    (a: any) => {
      a.corpMaintenanceAccessQuote.runId++;
    },
  ],
  [
    "state cost",
    (a: any) => {
      a.costs[0].maintenanceSourceCardId = "other";
    },
  ],
  [
    "price total",
    (a: any) => {
      a.corpMaintenanceAccessQuote.before.totalCost++;
    },
  ],
  [
    "nested price",
    (a: any) => {
      a.corpMaintenanceAccessQuote.after.extra = true;
    },
  ],
  [
    "payability",
    (a: any) => {
      a.corpMaintenanceAccessQuote.after.canTrash = "yes";
    },
  ],
  [
    "repair amount",
    (a: any) => {
      a.corpMaintenanceAccessQuote.repairCost.credits = NaN;
    },
  ],
  [
    "repair shape",
    (a: any) => {
      a.corpMaintenanceAccessQuote.repairCost.extra = true;
    },
  ],
])("rejects native quote drift at DTO and owner: %s", (_name, mutate) => {
  const f = native("c22-drift", 6),
    input = f.input(f.state);
  const action = input.legalActions.find(
    (a) => a.type === "enter_maintenance",
  )!;
  mutate(action);
  expect(() => readMaintenanceAccessQuote(input, action)).toThrow();
  expect(() => buildAiDecisionInputDto(input)).toThrow();
});

it("does not replace a missing quote, disagreeing paired price, or another access index with scalar data", () => {
  const f = native("c22-no-fallback", 6),
    input = f.input(f.state);
  const enter = input.legalActions.find((a) => a.type === "enter_maintenance")!,
    decline = input.legalActions.find((a) => a.type === "decline_maintenance")!;
  const missing = structuredClone(input);
  delete missing.legalActions.find((a) => a.type === "enter_maintenance")!
    .corpMaintenanceAccessQuote;
  expect(() => chooseAiAction(missing)).toThrow();
  const disagree = structuredClone(input);
  const dq = disagree.legalActions.find(
    (a) => a.actionId === decline.actionId,
  )!.corpMaintenanceAccessQuote!;
  if (!dq.complete) throw Error("complete native fact required");
  dq.after.canTrash = true;
  expect(() => chooseAiAction(disagree)).toThrow();
  enter.payload!.accessIndex = Number(enter.payload!.accessIndex) + 1;
  expect(() => readMaintenanceAccessQuote(input, enter)).toThrow();
});

const invalidContributionAmounts = [
  ["zero", 0],
  ["other positive integer", 1],
  ["negative", -1],
  ["fraction", 4.5],
  ["NaN", Number.NaN],
  ["positive infinity", Number.POSITIVE_INFINITY],
  ["negative infinity", Number.NEGATIVE_INFINITY],
  ["different safe maximum", Number.MAX_SAFE_INTEGER],
  ["unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ["missing", undefined],
  ["null", null],
  ["numeric text", "4"],
] as const;

it.each(
  (["enter_maintenance", "decline_maintenance"] as const).flatMap((type) =>
    invalidContributionAmounts.map(([name, amount]) => ({
      type,
      name,
      amount,
    })),
  ),
)(
  "rejects $type payload amount $name at DTO, paired reader and productive planner",
  ({ type, amount }) => {
    const f = native("c22-contribution-amount-binding", 6),
      input = f.input(f.state),
      action = input.legalActions.find((a) => a.type === type)!,
      enter = input.legalActions.find((a) => a.type === "enter_maintenance")!;
    expect(action.payload?.amount).toBe(4);
    expect(action.corpMaintenanceAccessQuote).toMatchObject({
      complete: true,
      after: { sourceContribution: 4 },
    });
    if (amount === undefined) delete action.payload!.amount;
    else action.payload!.amount = amount as unknown as number;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "invalid_corp_maintenance_access_quote",
    );
    expect(() => readMaintenanceAccessQuote(input, action)).toThrow(
      "invalid_corp_maintenance_access_quote",
    );
    // A malformed paired Decline may not traverse the valid Enter route either.
    expect(() => readMaintenanceAccessQuote(input, enter)).toThrow(
      "invalid_corp_maintenance_access_quote",
    );
    expect(() => chooseAiAction(input)).toThrow(
      "invalid_corp_maintenance_access_quote",
    );
  },
);

it("requires a positive offered amount even when hidden visibility leaves the effect quote incomplete", () => {
  const f = native("c22-incomplete-contribution-amount", 6, 186),
    input = f.input(f.state),
    action = input.legalActions.find((a) => a.type === "decline_maintenance")!;
  expect(action.corpMaintenanceAccessQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  action.payload!.amount = 0;
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_corp_maintenance_access_quote",
  );
});

it("accepts actual normal Runner installation metadata and blocks an actually concealed installation before payment lookups", () => {
  const known = native("c22-known-rig", 6, 248);
  expect(known.state.cardInstances[known.rigCard!]!.faceup).toBe(true);
  expect(
    known
      .input(known.state)
      .legalActions.find((a) => a.type === "enter_maintenance")!
      .corpMaintenanceAccessQuote?.complete,
  ).toBe(true);
  const hidden = native("c22-hidden-rig", 6, 186),
    instance = hidden.state.cardInstances[hidden.rigCard!]!;
  expect(instance.faceup).toBe(false);
  const action = getLegalActions(hidden.state, "corp").find(
    (a) => a.type === "enter_maintenance",
  )!;
  const quote = visibleMaintenanceAccessQuote(hidden.state, action, () => {
    throw Error("opposing payment lookup before visibility proof");
  });
  expect(quote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  const different = structuredClone(hidden.state);
  different.cardInstances[hidden.rigCard!]!.definitionId = 190;
  const changed = getLegalActions(different, "corp").find(
    (a) => a.type === "enter_maintenance",
  )!;
  expect(changed.corpMaintenanceAccessQuote).toEqual(quote);
  expect(() => chooseAiAction(hidden.input(hidden.state))).toThrow();
});

it("keeps inactive opposing Grip/Stack identities outside the quote and rejects unproved nested source contracts", () => {
  const f = native("c22-scope", 6),
    enter = getLegalActions(f.state, "corp").find(
      (a) => a.type === "enter_maintenance",
    )!;
  const variant = structuredClone(f.state);
  for (const id of [...variant.runner.grip, ...variant.runner.stack])
    variant.cardInstances[id]!.definitionId = 190;
  expect(
    getLegalActions(variant, "corp").find(
      (a) => a.type === "enter_maintenance",
    )!.corpMaintenanceAccessQuote,
  ).toEqual(enter.corpMaintenanceAccessQuote);
  const original = implementations.cardImplementationForDefinitionId;
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((id) => {
    const source = original(id);
    if (id !== 626 || !source) return source;
    if (!source.maintenance?.accessProtection) throw new Error("Generic access-protection contract missing in fixture");
    return {
      ...source,
      maintenance: {
        ...source.maintenance!,
        accessProtection: {
          ...source.maintenance!.accessProtection,
          contribution: Object.assign(
            {},
            source.maintenance!.accessProtection.contribution,
            { unprovedFutureAmount: true },
          ),
        },
      },
    };
  });
  expect(
    getLegalActions(f.state, "corp").find(
      (a) => a.type === "enter_maintenance",
    )!.corpMaintenanceAccessQuote,
  ).toMatchObject({
    complete: false,
    reason: "unsupported_maintenance_contract",
  });
});
