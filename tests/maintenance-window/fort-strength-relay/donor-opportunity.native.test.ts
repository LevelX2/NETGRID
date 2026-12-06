import { afterEach, expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  putCorpRootInRemote,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { currentCorpRezStateCostFacts } from "../../../packages/ai/src/actions/corp-rez-state-cost-facts";
import { corpRezStateCostOpportunity } from "../../../packages/ai/src/corp/defense/rez-state-cost-opportunity";
import { fortFixture, apply, offered, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
const hidden = CARD_DEFINITIONS.find(
  (c) =>
    c.side === "runner" &&
    c.type === "resource" &&
    c.subtypes.includes("hidden"),
)!;
function fixture(reverse = false, concealed = false) {
  const f = fortFixture([], 670, [638], concealed ? [hidden.id] : []);
  const source = putCorpRootInRemote(f.state, 671);
  Object.assign(f.state.cardInstances[source]!, { rezzed: true, faceup: true });
  const agenda = putCorpRootInRemote(f.state, 638);
  f.state.cardInstances[agenda]!.faceup = true;
  const critical = addRezzedCorpIceForTest(
    f.state,
    491,
    "r1",
    reverse ? "z-critical" : "a-critical",
  );
  const spare = addRezzedCorpIceForTest(
    f.state,
    491,
    "archives",
    reverse ? "a-spare" : "z-spare",
  );
  f.state.corp.credits = 3;
  if (concealed) {
    const resource = moveRunnerCardToGrip(f.state, hidden.id);
    f.state = apply(
      f.state,
      offered(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === resource,
      ),
    );
  }
  const before = structuredClone(f.state);
  const state = apply(
    f.state,
    offered(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const cards = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === "corp")
      cards.set(c.definitionId, (cards.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "donor-review",
      side: "corp",
      cards: [...cards].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return { ...f, before, state, input, source, critical, spare };
}
it.each([false, true])(
  "preserves agenda protection between equally priced donors, independently of IDs (%s)",
  (reverse) => {
    const f = fixture(reverse);
    const routes = f.input.legalActions.filter(
      (a) => a.corpIceRezPaymentQuote?.derezDiscount,
    );
    expect(routes).toHaveLength(2);
    const critical = routes.find(
      (a) =>
        a.corpIceRezPaymentQuote!.derezDiscount!.donorIceInstanceId ===
        f.critical,
    )!;
    const spare = routes.find(
      (a) =>
        a.corpIceRezPaymentQuote!.derezDiscount!.donorIceInstanceId === f.spare,
    )!;
    expect(
      corpRezStateCostOpportunity(f.input, critical)!.exposureLoss,
    ).toBeGreaterThan(
      corpRezStateCostOpportunity(f.input, spare)!.exposureLoss,
    );
    const saved = hashState(f.state),
      decision = chooseAiAction(f.input),
      plan = decision.decisionDebug!.planFirstDecision!;
    expect(hashState(f.state)).toBe(saved);
    expect(decision).toMatchObject({
      actionId: spare.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: spare.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const after = apply(f.state, spare);
    expect(validateGameState(after).ok).toBe(true);
    expect(after.corp.credits).toBe(0);
    expect(after.cardInstances[f.critical]!.rezzed).toBe(true);
    expect(after.cardInstances[f.spare]!.rezzed).toBe(false);
    expect(after.cardInstances[f.source]!.maintenance).toBe(true);
    expect(after.cardInstances[f.ice]!.rezzed).toBe(true);
    assertReplay(f.before, after);
  },
);
it.each([
  "missing",
  "state",
  "source",
  "donor",
  "target",
  "geometry",
  "source_active",
  "scope",
  "strength",
  "runner_rig",
])("rejects drift in current state-cost facts (%s)", (drift) => {
  const f = fixture(),
    action = structuredClone(
      f.input.legalActions.find(
        (a) => a.corpIceRezPaymentQuote?.derezDiscount,
      )!,
    );
  f.input.legalActions = f.input.legalActions.map((a) =>
    a.actionId === action.actionId ? action : a,
  );
  const q = action.corpRezStateCostQuote!;
  expect(q.complete).toBe(true);
  if (drift === "missing") delete action.corpRezStateCostQuote;
  if (drift === "state") q.stateVersion++;
  if (drift === "source") q.sourceCardInstanceId = "foreign";
  if (drift === "donor") q.donorIceInstanceId = "foreign";
  if (drift === "target") q.targetIceInstanceId = "foreign";
  if (drift === "scope") Reflect.set(q, "scope", "foreign");
  if (q.complete && drift === "strength")
    q.servers.find((s) => s.id === "r1")!.ice[0]!.strength = NaN;
  if (q.complete && drift === "runner_rig") q.runnerRig = [];
  if (q.complete && drift === "geometry")
    q.servers.find((s) => s.id === "r1")!.ice = [];
  if (q.complete && drift === "source_active")
    q.servers
      .flatMap((s) => s.root)
      .find((c) => c.instanceId === f.source)!.maintenance = false;
  expect(() => currentCorpRezStateCostFacts(f.input, action)).toThrow(
    drift === "strength" ? /corp_board_run_projection_invalid/ : /state_cost/,
  );
});
it("keeps an unproven concealed Runner source explicitly unknown without projected numbers", () => {
  const f = fixture(false, true);
  const action = f.input.legalActions.find(
    (a) => a.corpIceRezPaymentQuote?.derezDiscount,
  )!;
  expect(action.corpRezStateCostQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  expect(action.corpRezStateCostQuote).not.toHaveProperty("servers");
  expect(corpRezStateCostOpportunity(f.input, action)).toBeUndefined();
  expect(JSON.stringify(f.input)).not.toContain(hidden.title);
  expect(validateGameState(f.state).ok).toBe(true);
});
it("keeps the complete Corp-private counterfactual out of numbered offers and public events", () => {
  const f = fixture();
  const action = f.input.legalActions.find(
    (a) => a.corpIceRezPaymentQuote?.derezDiscount,
  )!;
  expect(action.corpRezStateCostQuote?.complete).toBe(true);
  const view = getPlayerView(f.state, "corp");
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    "corpRezStateCostQuote",
  );
  expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
    "after_state_costs_and_target_rez",
  );
  const after = apply(
    f.state,
    getLegalActions(f.state, "corp").find(
      (a) => a.actionId === action.actionId,
    )!,
  );
  expect(
    JSON.stringify(getPlayerView(after, "runner").publicEvents),
  ).not.toContain("after_state_costs_and_target_rez");
});
