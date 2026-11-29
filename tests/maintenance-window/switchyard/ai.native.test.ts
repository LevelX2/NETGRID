import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { assessPostPassIceMoveDefense } from "../../../packages/ai/src/corp/defense/post-pass-ice-move-defense";
import { validatePostPassIceMoveQuote } from "../../../packages/ai/src/actions/post-pass-ice-move-quote";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { apply, corpDeck, movement, window } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: ReturnType<typeof window>["state"]) {
  return buildAiDecisionInput(state, "corp", {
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
}
it("uses the actual Defense plan, step, route and executor to stop a current terminal theft using an empty remote donor", () => {
  const f = window({ terminal: true });
  const before = input(f.state);
  expect(getPlayerView(f.state, "runner").own.agendaPoints).toBe(5);
  const action = before.legalActions.find(
    (a) => a.actionId === movement(f.state).actionId,
  )!;
  expect(action.payload?.passedIceId).toBe(f.passedId);
  expect(validatePostPassIceMoveQuote(before, action)?.passedIceId).toBe(
    f.passedId,
  );
  expect(assessPostPassIceMoveDefense(before, action)?.productive).toBe(true);
  const decision = chooseCorpAction(before);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(decision.actionId).toBe(action.actionId);
  expect(debug.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const selected = getLegalActions(f.state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  const state = apply(f.state, selected);
  expect(state.cardInstances[f.sourceId]!.maintenance).toBe(true);
  expect(state.run!.approachedIceId).toBe(f.iceId);
});

it.each([
  "no terminal agenda",
  "occupied donor",
  "affordable moved ICE",
  "old ICE already paid",
])("declines the real movement for %s", (scenario) => {
  const f = window({
    terminal: scenario !== "no terminal agenda",
    protectedOrigin: scenario === "occupied donor",
    breaker:
      scenario === "affordable moved ICE" ||
      scenario === "old ICE already paid",
    oldRezzed: scenario === "old ICE already paid",
    ...(scenario === "affordable moved ICE" ? { runCredits: 5 } : {}),
    ...(scenario === "old ICE already paid" ? { runCredits: 3 } : {}),
  });
  if (scenario === "old ICE already paid")
    expect(f.state.runner.credits).toBe(1);
  const before = input(f.state),
    action = before.legalActions.find(
      (a) => a.actionId === movement(f.state).actionId,
    )!;
  const q = validatePostPassIceMoveQuote(before, action)!;
  expect(q.remainingIceBeforeIds).toEqual([]);
  expect(q.remainingIceAfterIds).toEqual([f.iceId]);
  expect(assessPostPassIceMoveDefense(before, action)?.productive).toBe(false);
  const decision = chooseCorpAction(before);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    before.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("decline_rez");
});

it.each([
  "version",
  "action",
  "source",
  "definition",
  "target",
  "passed ICE",
  "cost",
  "shutdown",
  "old path",
  "unknown field",
  "missing effective ICE",
])(
  "rejects private Engine-quote %s drift without choosing an alternative action",
  (drift) => {
    const f = window({ terminal: true }),
      before = input(f.state);
    const action = structuredClone(
      before.legalActions.find(
        (a) => a.actionId === movement(f.state).actionId,
      )!,
    );
    const q = JSON.parse(
      String(action.payload!.corpPostPassIceMoveQuoteJson),
    ) as Record<string, unknown>;
    if (drift === "version")
      q.stateVersion = before.playerView.stateVersion + 1;
    if (drift === "action") q.actionId = "foreign";
    if (drift === "source") q.sourceCardId = f.iceId;
    if (drift === "definition") q.sourceDefinitionId = 622;
    if (drift === "target") q.targetServerId = f.originId;
    if (drift === "passed ICE") q.passedIceId = f.iceId;
    if (drift === "cost") q.creditCost = 0;
    if (drift === "shutdown") q.sourceMaintenanceAfter = false;
    if (drift === "old path") q.remainingIceAfterIds = [f.iceId, f.passedId];
    if (drift === "unknown field") q.freeMove = true;
    if (drift === "missing effective ICE")
      delete (q.movedIce as Record<string, unknown>).effectiveRunQuote;
    action.payload!.corpPostPassIceMoveQuoteJson = JSON.stringify(q);
    expect(() => validatePostPassIceMoveQuote(before, action)).toThrow();
  },
);

it("keeps a missing movement projection unavailable rather than pricing the shut-down source as a free continuation", () => {
  const f = window({ terminal: true }),
    before = input(f.state);
  const action = structuredClone(
    before.legalActions.find((a) => a.actionId === movement(f.state).actionId)!,
  );
  delete action.payload!.corpPostPassIceMoveQuoteJson;
  expect(validatePostPassIceMoveQuote(before, action)).toBeUndefined();
  expect(assessPostPassIceMoveDefense(before, action)?.productive).toBe(false);
});
