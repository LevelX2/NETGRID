import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import type { DefenseState } from "../../../packages/ai/src/plans/corp-core-plan-contracts";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { assessIceMaintenanceRepair } from "../../../packages/ai/src/corp/defense/ice-maintenance-repair";
import { validateIceMaintenanceRepairQuote } from "../../../packages/ai/src/actions/ice-maintenance-repair-facts";
import { apply, offer } from "./fixture";
import { nativeInput } from "../final-support/fixture";

afterEach(resetResidentPlanPortfolioMemory);

// SP-962 / pairing 1006 G6 D22: same visible damaged R&D Iris, Lattice,
// six credits and two clicks. The operation must enter the existing Defense owner.
function fixture(credits = 6) {
  let state = createGameAfterSetup({
    seed: "P1006-repair-operation-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 669, quantity: 1 },
        { id: 659, quantity: 1 },
        { id: 645, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 629, quantity: 1 }],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  const source = moveCorpCardToHq(state, 669);
  keepOnlyCorpHqCards(state, [source]);
  const target = putCorpIceOnServer(state, "rd", 659);
  state.cardInstances[target]!.rezzed = true;
  state.cardInstances[target]!.faceup = true;
  state.cardInstances[target]!.maintenance = true;
  const hq = putCorpIceOnServer(state, "hq", 645);
  state.cardInstances[hq]!.rezzed = false;
  state.cardInstances[hq]!.faceup = false;
  installRunnerProgramForTest(state, 629);
  state.runner.credits = 0;
  state.corp.credits = credits;
  state.corp.clicks = 2;
  return { state, source, target };
}
function inspect(f: ReturnType<typeof fixture>) {
  const input = nativeInput(f.state, "corp");
  const action = input.legalActions.find(
    (a) =>
      a.type === "play_operation" &&
      a.source === f.source &&
      a.payload?.targetCardId === f.target,
  )!;
  expect(action).toBeDefined();
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: f.state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
  return { input, action, candidate };
}

it.each([6, 0])(
  "owns the real zero-credit repair operation with %s credits, even without an affordable normal repair",
  (credits) => {
    const f = fixture(credits),
      { input, action, candidate } = inspect(f),
      before = hashState(f.state);
    expect(action.corpIceMaintenanceRepairQuote).toMatchObject({
      complete: true,
      sourceCardInstanceId: f.source,
      sourceDefinitionId: 669,
      targetCardInstanceId: f.target,
      targetDefinitionId: 659,
      currentCost: { clicks: 1, credits: 0 },
    });
    expect(assessIceMaintenanceRepair(input, candidate, [])).toMatchObject({
      signal: {
        phase: "repair_ice_maintenance",
        sourceCardInstanceId: f.source,
        targetIceInstanceId: f.target,
        actionIds: [action.actionId],
      },
    });
    // Isolate this already proven repair parent from unrelated hand-development.
    input.legalActions = input.legalActions.filter((a) =>
      [
        "play_operation",
        "repair_card",
        "gain_credit",
        "draw_card",
        "end_turn",
      ].includes(a.type),
    );
    const decision = chooseCorpAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const pf = decision.decisionDebug!.planFirstDecision!;
    const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
      (i) => i.moduleId === "corp.defend_servers",
    );
    expect((owner!.moduleState as DefenseState).signals).toContainEqual(
      expect.objectContaining({
        phase: "repair_ice_maintenance",
        sourceCardInstanceId: f.source,
        targetIceInstanceId: f.target,
        actionIds: [action.actionId],
      }),
    );
    if (decision.actionId === action.actionId)
      expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(hashState(f.state)).toBe(before);
    const next = apply(f.state, action, decision.selectedChoices);
    expect(next.cardInstances[f.target]!.maintenance).toBeUndefined();
    expect(next.corp.credits).toBe(credits);
    expect(next.corp.clicks).toBe(1);
    expect(next.corp.archives).toContain(f.source);
    const replay = replayEvents(
      f.state,
      next.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
  },
);

it("keeps unrezzed ICE conditional and binds both operation and target", () => {
  const f = fixture();
  f.state.cardInstances[f.target]!.rezzed = false;
  f.state.cardInstances[f.target]!.faceup = false;
  const { input, action, candidate } = inspect(f);
  expect(assessIceMaintenanceRepair(input, candidate, [])).toMatchObject({
    evidenceCode: expect.stringContaining(
      "unrezzed_source_future_rez_required",
    ),
  });
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("corpIceMaintenanceRepairQuote");
  for (const change of [
    { sourceCardInstanceId: f.target },
    { targetCardInstanceId: f.source },
    { currentCost: { clicks: 1, credits: 2 } },
    { stateVersion: -1 },
  ]) {
    const changed = structuredClone(action);
    Object.assign(changed.corpIceMaintenanceRepairQuote!, change);
    expect(() => validateIceMaintenanceRepairQuote(changed)).toThrow();
  }
});
