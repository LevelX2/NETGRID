import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { corpIceRezSupportEmptyTargetDispositionEvidence } from "../corp/defense/corp-defense-rez-support-facts";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

import { boundCurrentStepProjection, exactCreditDelta } from "../plans/turn-projection";

it("projects the bound post-rez balance after the variable operation price", () => {
  const { i, action, s, candidate } = fixture(107, 72, true);
  const applied = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!applied.ok) throw Error(JSON.stringify(applied.error));
  const projection = boundCurrentStepProjection(i, candidate);
  expect(applied.state.corp.credits).toBeGreaterThan(s.corp.credits);
  expect(exactCreditDelta(candidate, projection)).toBe(
    applied.state.corp.credits - s.corp.credits,
  );
  expect(projection?.liquidCreditCost).toBe(1);
});

function fixture(
  operation = 109,
  target = 82,
  overflow = false,
) {
  const d = catalog.decks.find(
    (d) =>
      d.standardDeckId ===
      "standard_proteus_corp_variable_ice_gauntlet_2026_05_25",
  )!;
  let s = createGameAfterSetup({
    seed: "meta568-operation-effect",
    corpDeck: {
      id: d.standardDeckId,
      name: d.name,
      side: "corp",
      identity: d.identityCardId,
      cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
    },
  });
  const draw = getLegalActions(s, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const r = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  s = r.state;
  const builder = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(operation)
    .withCorpIceOnServer("rd", target)
    .withCorpCredits(1);
  if (overflow) {
    builder
      .withCorpCardInHq(60)
      .withCorpCardInHq(65)
      .withCorpCardInHq(66)
      .withCorpCardInHq(63)
      .withCorpCardInHq(69);
    s.corp.clicks = 1;
  }
  const i = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: d.standardDeckId,
      side: "corp",
      cards: d.cards.map((c) => ({ cardId: c.cardId, quantity: c.quantity })),
    },
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: i.side,
    stateVersion: i.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const action = i.legalActions.find(
    (a) =>
      a.type === "play_operation" &&
      a.payload?.targetCardId &&
      (!a.payload.xValue || a.payload.xValue === 1),
  )!;
  return {
    s,
    i,
    action,
    candidate: candidates.find((c) => c.actionId === action.actionId)!,
  };
}
it.each([
  109,
  107,
])(
  "dispositions the actual empty Gatekeeper result of %s through the live DTO",
  (operation) => {
    const p = fixture(operation),
      before = hashState(p.s),
      input = JSON.stringify(p.i);
    expect(
      corpIceRezSupportEmptyTargetDispositionEvidence(p.i, p.candidate),
    ).toMatch(/^corp_rez_support_empty_current_effect:rd:/);
    expect(hashState(p.s)).toBe(before);
    expect(JSON.stringify(p.i)).toBe(input);
  },
);
it.each([
  70,
  72,
  92,
])("preserves the real stopper, income or paid effect on %s", (target) => {
  const p = fixture(109, target);
  expect(
    corpIceRezSupportEmptyTargetDispositionEvidence(p.i, p.candidate),
  ).toBeUndefined();
});
it.each(["stale", "source", "action", "target", "cost"])(
  "does not accept a %s operation-effect binding",
  (kind) => {
    const p = fixture(),
      q = JSON.parse(p.action.payload!.operationFreeRezRunQuoteJson as string);
    if (kind === "stale") q.stateVersion--;
    if (kind === "source") q.sourceCardId = "other";
    if (kind === "action") q.operationActionId = "other";
    if (kind === "target") q.postRez.cardId = "other";
    if (kind === "cost") q.creditCost++;
    p.action.payload!.operationFreeRezRunQuoteJson = JSON.stringify(q);
    expect(() =>
      corpIceRezSupportEmptyTargetDispositionEvidence(p.i, p.candidate),
    ).toThrow(PlanResolutionFailure);
  },
);

it.each([
  109,
  107,
])("keeps %s out of an empty encounter even with HQ overflow", (operation) => {
  const { i, action } = fixture(operation, 82, true);
  expect(i.playerView.own.gripOrHq.length).toBeGreaterThan(
    i.playerView.own.maxHandSize,
  );
  const decision = chooseAiAction(i, { persistTacticalPlanMemory: false });
  expect(decision.fallbackUsed).toBe(false);
  const selected = i.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  );
  expect(selected).toBeDefined();
  expect(
    selected?.type === "play_operation" &&
      selected.payload?.targetCardId === action.payload?.targetCardId,
  ).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.dispositions,
  ).toContainEqual(
    expect.objectContaining({
      actionId: action.actionId,
      ownerModuleId: "corp.defend_servers",
      evidenceCode: expect.stringMatching(
        /^corp_rez_support_empty_current_effect:rd:/,
      ),
    }),
  );
});
