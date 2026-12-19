import { afterEach, expect, it, vi } from "vitest";
import * as implementations from "../../../packages/engine/src/card-implementations/registry";
import * as planning from "../../../packages/cards/src/planning/index";
import { moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import {
  applyAction,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedDefenseRootToHq } from "../../../packages/ai/src/corp/defense/root-to-hq";
import {
  fixture,
  run,
  corpDeck,
  assertReplay,
  apply,
  offer,
  chooseCards,
} from "./fixture";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});
it("keeps the optional access penalty unresolved and does not pay to rescue a safe vault", () => {
  const f = fixture(674, true);
  f.state.runner.credits = 0;
  const before = structuredClone(f.state),
    state = run(f),
    { action, d } = currentDecision(state);
  expect(action.corpRootToHqQuote).toMatchObject({
    complete: true,
    targets: expect.arrayContaining([
      expect.objectContaining({
        cardInstanceId: f.target,
        removal: { complete: false, reason: "unresolved_access_effects" },
      }),
    ]),
  });
  expect(d.selectedChoices?.selectedOptionIds).toEqual([]);
  const after = apply(state, action, d.selectedChoices);
  expect(after.corp.credits).toBe(state.corp.credits);
  expect(after.cardInstances[f.target]!.zone).toEqual(
    state.cardInstances[f.target]!.zone,
  );
  assertReplay(before, after);
});
it.each([599, 675])(
  "native Defense rescues %s through its exact current choice and applies it",
  (definition) => {
    const f = fixture(definition),
      before = structuredClone(f.state),
      state = run(f);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: "back-exit-native",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const copy = structuredClone(input),
      d = chooseAiAction(input);
    expect(input).toEqual(copy);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([f.target]);
    const debug = d.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(() => selectedDefenseRootToHq(input, action)).toThrow();
    const drift = structuredClone(input);
    drift.playerView.stateVersion++;
    expect(() =>
      selectedDefenseRootToHq(
        drift,
        action,
        residentPlanPortfolioSnapshot(input),
      ),
    ).toThrow();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: d.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: d.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.hq).toContain(f.target);
    expect(result.state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
    expect(result.state.run?.breach).toBeDefined();
    assertReplay(before, result.state);
  },
);

function currentDecision(state: ReturnType<typeof fixture>["state"]) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "back-exit-value-native",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const before = structuredClone(input),
    d = chooseAiAction(input);
  expect(input).toEqual(before);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(d.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  return { input, d, action };
}
it("declines a safe ordinary node and pays nothing, then checks the real access offers", () => {
  const f = fixture(675, true);
  f.state.runner.credits = 0;
  const before = structuredClone(f.state),
    state = run(f),
    { d, action } = currentDecision(state);
  expect(action.corpRootToHqQuote).toMatchObject({
    complete: true,
    targets: [
      {
        cardInstanceId: f.target,
        removal: { complete: true, affordable: false, creditCost: 3 },
      },
    ],
  });
  expect(d.selectedChoices?.selectedOptionIds).toEqual([]);
  let s = apply(state, action, d.selectedChoices);
  expect(s.corp.credits).toBe(state.corp.credits);
  expect(s.cardInstances[f.sources[0]!]!.maintenance).toBeUndefined();
  expect(s.cardInstances[f.target]!.zone).toEqual(
    state.cardInstances[f.target]!.zone,
  );
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "access_card"),
  );
  expect(s.run?.accessedCardId).toBe(f.target);
  expect(
    getLegalActions(s, "runner").some((a) => a.type === "trash_accessed_card"),
  ).toBe(false);
  assertReplay(before, s);
});
it("still protects a stealable agenda from a Runner with no credits", () => {
  const f = fixture();
  f.state.runner.credits = 0;
  const { d } = currentDecision(run(f));
  expect(d.selectedChoices?.selectedOptionIds).toEqual([f.target]);
});
it("declines an access ambush", () => {
  const f = fixture(527);
  const { d } = currentDecision(run(f));
  expect(d.selectedChoices?.selectedOptionIds).toEqual([]);
});

it.each([599, 674])(
  "declines a supported 30-credit rescue of %s even with enough money",
  (id) => {
    const implementation =
        implementations.cardImplementationForDefinitionId(700)!,
      spec = planning.planningCardByDefinitionId(700)!;
    const implReader = implementations.cardImplementationForDefinitionId,
      planningReader = planning.planningCardByDefinitionId;
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) =>
      id !== 700
        ? implReader(id)
        : {
            ...implementation,
            successfulRunFollowups: implementation.successfulRunFollowups!.map(
              (f) =>
                f.kind !== "corp_root_to_hq"
                  ? f
                  : {
                      ...f,
                      costs: [
                        { kind: "enter_maintenance", amount: 1 },
                        { kind: "credit", amount: 30 },
                      ],
                    },
            ),
          },
    );
    vi.spyOn(planning, "planningCardByDefinitionId").mockImplementation((id) =>
      id !== 700
        ? planningReader(id)
        : {
            ...spec,
            engine: {
              ...spec.engine,
              successfulRunFollowups: spec.engine.successfulRunFollowups!.map(
                (f) =>
                  f.kind !== "corp_root_to_hq"
                    ? f
                    : {
                        ...f,
                        costs: [
                          { kind: "enter_maintenance", amount: 1 },
                          { kind: "credit", amount: 30 },
                        ],
                      },
              ),
            },
          },
    );
    const f = fixture(id, id === 674);
    f.state.corp.credits = 60;
    const state = run(f),
      before = structuredClone(state),
      { d, action } = currentDecision(state);
    expect(action.corpRootToHqQuote?.activationCredits).toBe(30);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([]);
    const after = apply(state, action, d.selectedChoices);
    expect(after.corp.credits).toBe(60);
    expect(after.cardInstances[f.sources[0]!]!.maintenance).toBeUndefined();
    assertReplay(before, after);
  },
);

it.each(["rescue", "decline"] as const)(
  "projects the actual %s price and stops at the Engine continuation",
  (mode) => {
    const f = fixture(675);
    if (mode === "decline") f.state.runner.credits = 0;
    const state = run(f),
      { input, action, d } = currentDecision(state);
    const candidate = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    })[0]!;
    const price = mode === "rescue" ? 1 : 0;
    expect(boundCurrentStepProjection(input, candidate)).toMatchObject({
      liquidCreditCost: price,
      boundaryKind: "engine_continuation",
    });
    const after = apply(state, action, d.selectedChoices);
    expect(state.corp.credits - after.corp.credits).toBe(price);
  },
);
it("uses recurring trash credits in the same budget as the actual access offers", () => {
  const f = fixture(675, false, 1, [260]),
    program = moveRunnerCardToGrip(f.state, 260);
  f.state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === program,
    ),
  );
  f.state.runner.credits = 1;
  const state = run(f),
    { d, action } = currentDecision(state);
  expect(action.corpRootToHqQuote).toMatchObject({
    complete: true,
    targets: [{ removal: { affordable: true, creditCost: 3 } }],
  });
  expect(d.selectedChoices?.selectedOptionIds).toEqual([f.target]);
  let accessed = chooseCards(state, []);
  accessed = apply(
    accessed,
    offer(accessed, "runner", (a) => a.type === "access_card"),
  );
  expect(
    getLegalActions(accessed, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(true);
});
it("includes a publicly known alternative free-trash ability even when the ordinary trash price is unaffordable", () => {
  const f = fixture(57, false, 1, [203]),
    resource = moveRunnerCardToGrip(f.state, 203);
  f.state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === resource,
    ),
  );
  // Public-source fixture frame, before the run; no concealed identity is quoted.
  f.state.cardInstances[resource]!.faceup = true;
  f.state.runner.credits = 4;
  const state = run(f),
    { action } = currentDecision(state);
  expect(action.corpRootToHqQuote).toMatchObject({
    complete: true,
    targets: [
      { removal: { affordable: true, alternativeTrash: true, creditCost: 8 } },
    ],
  });
  let accessed = chooseCards(state, []);
  accessed = apply(
    accessed,
    offer(accessed, "runner", (a) => a.type === "access_card"),
  );
  expect(
    getLegalActions(accessed, "runner").some(
      (a) =>
        a.type === "trash_accessed_card" &&
        a.payload?.hiddenResourceCurrentAccessTrash === true,
    ),
  ).toBe(true);
});
it("retains an explicit unknown for a concealed installed Runner source without disclosing its identity", () => {
  const f = fixture(674, false, 1, [203]),
    resource = moveRunnerCardToGrip(f.state, 203);
  f.state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === resource,
    ),
  );
  f.state.cardInstances[resource]!.faceup = false;
  const state = run(f),
    { action, d } = currentDecision(state);
  expect(action.corpRootToHqQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  expect(JSON.stringify(action.corpRootToHqQuote)).not.toContain(
    '"definitionId":203',
  );
  expect(action.corpRootToHqQuote).not.toHaveProperty("targets");
  expect(d.selectedChoices?.selectedOptionIds).toEqual([]);
});
