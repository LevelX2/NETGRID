import { afterEach, expect, it } from "vitest";
import {
  fixture,
  operation,
  moveToHq,
} from "../../../../tests/maintenance-window/neutral-operations/fixture";
import {
  apply,
  offer,
  choose,
  assertReplay,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  input,
  candidates,
} from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { trimRd } from "../../../../tests/maintenance-window/shift-planner/fixture";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { corpCandidatePreservesVoluntaryDrawHorizon } from "./corp-draw-action-facts";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { chooseCorpAction } from "../index";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { rd: 7, spg: false, safe: true, gross: 4, mandatory: 3 },
  { rd: 7, spg: true, safe: false, gross: 5, mandatory: 4 },
  { rd: 8, spg: true, safe: true, gross: 5, mandatory: 4 },
])(
  "quotes ordinary operation draw and the next actual mandatory draw: %j",
  ({ rd, spg, safe, gross, mandatory }) => {
    let state = fixture(628, 20);
    for (let n = 0; n < 2; n++) {
      const id = addRezzedCorpRootForTest(
        state,
        7,
        `r${n + 2}`,
        "draw-lab-" + n,
      );
      state.cardInstances[id]!.advancementCounters = 3;
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === id,
        ),
      );
    }
    if (spg) {
      const id = moveToHq(state, 29);
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === id &&
            a.payload?.serverId === "new_remote",
        ),
      );
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
      );
    }
    state.corp.credits = 4;
    state.corp.clicks = 2;
    trimRd(state, rd);
    const initial = structuredClone(state),
      i = input(state, "corp"),
      action = operation(state, 628)!;
    const candidate = candidates(i).find(
      (c) => c.actionId === action.actionId,
    )!;
    expect(candidate.economyProjection).toMatchObject({
      cardsDrawn: gross,
      netDrawPileDelta: -4,
      netHandDelta: 3,
      reliability: "guaranteed",
    });
    expect(
      action.payload?.corpZoneTransitionProjectionMandatoryGrossDrawCountAfter,
    ).toBe(mandatory);
    expect(corpCandidatePreservesVoluntaryDrawHorizon(i, candidate)).toBe(safe);
    const decision = chooseCorpAction(i),
      plan = decision.decisionDebug!.planFirstDecision!;
    expect(decision.fallbackUsed).toBe(false);
    expect(plan.selectedPlan?.moduleId).toBeTruthy();
    expect(plan.selectedStep?.stepId).toBeTruthy();
    expect(plan.route?.actionId).toBe(decision.actionId);
    if (!safe) expect(decision.actionId).not.toBe(action.actionId);
    state = apply(state, action);
    if (state.pendingChoice)
      state = choose(state, state.pendingChoice.options[0]!.id);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    if (state.pendingChoice && !state.winner)
      state = choose(state, state.pendingChoice.options[0]!.id);
    expect(state.winner).toBe(safe ? null : "runner");
    assertReplay(initial, state);
  },
);

it.each([
  { id: 628, amount: 4 },
  { id: 494, amount: 3 },
])(
  "shares operation facts with a different declarative caller: %j",
  ({ id, amount }) => {
    const state = fixture(id, 10),
      initial = structuredClone(state),
      i = input(state, "corp"),
      action = operation(state, id)!;
    const candidate = candidates(i).find(
      (c) => c.actionId === action.actionId,
    )!;
    expect(candidate.economyProjection).toMatchObject({
      cardsDrawn: amount,
      netHandDelta: amount - 1,
      netDrawPileDelta: -amount,
      reliability: "guaranteed",
    });
    const after = apply(state, action);
    expect(after.corp.hq).toHaveLength(state.corp.hq.length + amount - 1);
    assertReplay(initial, after);
    const missing = structuredClone(i),
      altered = missing.legalActions.find(
        (a) => a.actionId === action.actionId,
      )!;
    delete altered.payload!
      .corpZoneTransitionProjectionMandatoryGrossDrawCountAfter;
    const malformed = candidates(missing).find(
      (c) => c.actionId === action.actionId,
    )!;
    expect(corpCandidatePreservesVoluntaryDrawHorizon(missing, malformed)).toBe(
      false,
    );
    expect(malformed.economyProjection?.reliability).not.toBe("guaranteed");
  },
);
