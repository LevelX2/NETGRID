import { afterEach, expect, it, vi } from "vitest";
import {
  getPlayerView,
  getLegalActions,
  hashState,
  buildMatchPlayerOffer,
} from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import { currentCorpHandArchiveChoicePrice } from "../../../packages/ai/src/corp/hand-management/hand-archive-choice-facts";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { bindTurnPlanChoices } from "../../../packages/ai/src/plans/turn-planning-contracts";
import { corpArchivesRecyclingFeasibility } from "../../../packages/ai/src/corp/hand-management/hand-access-recovery";
import { validateCorpAccessRecoveryQuote } from "../../../packages/ai/src/actions/corp-access-recovery-facts";
import {
  corpFixture,
  toRunner,
  runRemote,
  apply,
  offer,
  assertReplay,
} from "../repair-reactive-group/fixture";
import { input, candidates } from "../repair-reactive-group/ai-fixture";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c20_cold-storage.card-spec";

import { bindRecoveryPriceForTest } from "./price-fixture";
import { recoveryFixture, matches } from "./fixture";
afterEach(() => {
  vi.restoreAllMocks();
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function decide(state: ReturnType<typeof recoveryFixture>["state"]) {
  const ai = input(state, "corp"),
    dto = buildAiDecisionInputDto(ai),
    current = { ...ai, ...dto };
  const decision = chooseAiAction(current),
    action = current.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  return { input: current, decision, action };
}
function nextCorp(state: ReturnType<typeof recoveryFixture>["state"]) {
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  return apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
}

it.each([1, 4])(
  "binds recovery or decline with %s credits and executes the surviving recycling route",
  (credits) => {
    const f = recoveryFixture(credits),
      before = structuredClone(f.state),
      hash = hashState(f.state),
      d = decide(f.state);
    const q = d.action.corpAccessRecoveryQuote!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error(q.reason);
    expect(corpArchivesRecyclingFeasibility(q.before).feasible).toBe(true);
    expect(corpArchivesRecyclingFeasibility(q.after).feasible).toBe(
      credits === 4,
    );
    const selected = credits === 1 ? "pass" : "recover";
    expect(d.decision.selectedChoices?.selectedOptionIds).toEqual([selected]);
    expect(
      d.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    expect(
      currentCorpHandArchiveChoicePrice(d.input, d.action, [selected])?.credits,
    ).toBe(credits === 1 ? 0 : 1);
    expect(hashState(f.state)).toBe(hash);
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
    ).not.toContain("corpAccessRecoveryQuote");
    expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
      "corpAccessRecoveryQuote",
    );
    let state = apply(f.state, d.action, d.decision.selectedChoices);
    state = nextCorp(state);
    expect(state.corp.rd).toHaveLength(0);
    const first = decide(state);
    expect(first.action.type).toBe(
      credits === 1 ? "activated_card_ability" : "repair_card",
    );
    expect(first.action.source).toBe(f.source);
    expect(
      first.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    state = apply(state, first.action, first.decision.selectedChoices);
    if (credits === 4) {
      const activation = decide(state);
      expect(activation.action.type).toBe("activated_card_ability");
      state = apply(
        state,
        activation.action,
        activation.decision.selectedChoices,
      );
    }
    const recycle = decide(state);
    state = apply(state, recycle.action, recycle.decision.selectedChoices);
    expect(state.corp.rd).toHaveLength(1);
    expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "end_turn"),
    );
    state = nextCorp(state);
    expect(state.winner).toBeNull();
    assertReplay(before, state);
  },
);

it("keeps recovery useful when another active recycler preserves the draw route", () => {
  const f = recoveryFixture(1, 1, 2),
    d = decide(f.state),
    q = d.action.corpAccessRecoveryQuote!;
  expect(q.complete && corpArchivesRecyclingFeasibility(q.after).feasible).toBe(
    true,
  );
  expect(d.decision.selectedChoices?.selectedOptionIds).toEqual(["recover"]);
  const after = apply(f.state, d.action, d.decision.selectedChoices);
  expect(after.corp.credits).toBe(0);
  expect(after.corp.hq).toContain(f.target);
  expect(after.cardInstances[f.sources[1]!]!.maintenance).not.toBe(true);
  assertReplay(f.state, after);
});

it.each(["obligation", "capacity"] as const)(
  "preserves the Engine-quoted %s despite a payable recovery",
  (mode) => {
    const f = recoveryFixture(4);
    if (mode === "obligation") f.state.activeObligationDebtCount = 3;
    else f.state.corp.maxHandSize = 0;
    const d = decide(f.state),
      q = d.action.corpAccessRecoveryQuote!;
    expect(q.complete).toBe(true);
    if (q.complete && mode === "obligation") expect(q.after.creditsDue).toBe(3);
    if (q.complete && mode === "capacity")
      expect(q.after.handSize).toBeGreaterThan(q.after.maximumHandSize);
    expect(d.decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
    assertReplay(f.state, apply(f.state, d.action, d.decision.selectedChoices));
  },
);

it("keeps expiring run credits out of the future repair budget and spends them through the common owner", () => {
  const f = recoveryFixture(3, 1);
  f.state.run!.corpRunTemporaryCredits = {
    sourceCardInstanceId: f.source,
    sourceDefinitionId: 675,
    remaining: 3,
    usableFor: "corp_costs_during_this_run",
    returnUnusedAtRunEnd: true,
  };
  const before = structuredClone(f.state),
    d = decide(f.state),
    q = d.action.corpAccessRecoveryQuote!;
  expect(q).toMatchObject({
    complete: true,
    creditCost: 1,
    temporaryCreditsPaid: 1,
    before: { generalCredits: 0 },
    after: { generalCredits: 0 },
  });
  expect(d.decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  const recovered = apply(f.state, d.action, {
    choiceId: f.state.pendingChoice!.choiceId,
    selectedOptionIds: ["recover"],
  });
  expect(recovered.run).toBeUndefined();
  expect(recovered.corp.credits).toBe(0);
  assertReplay(before, recovered);
});

it("keeps both required recycling actions ahead of funding when the mandatory draw is two", () => {
  const f = recoveryFixture(1, 2);
  f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
  const before = structuredClone(f.state),
    d = decide(f.state);
  expect(d.action.corpAccessRecoveryQuote).toMatchObject({
    complete: true,
    before: { mandatoryDrawCount: 2, drawsBeforeActionWindow: 2 },
  });
  expect(d.decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  let state = nextCorp(apply(f.state, d.action, d.decision.selectedChoices));
  expect(state.corp.rd).toHaveLength(0);
  for (let n = 0; n < 2; n++) {
    const activation = decide(state);
    expect(activation.action).toMatchObject({
      type: "activated_card_ability",
      source: f.source,
    });
    expect(
      activation.decision.decisionDebug?.planFirstDecision?.selectedPlan
        ?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    state = apply(
      state,
      activation.action,
      activation.decision.selectedChoices,
    );
    const target = decide(state);
    state = apply(state, target.action, target.decision.selectedChoices);
  }
  expect(state.corp.rd).toHaveLength(2);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  state = nextCorp(state);
  expect(state.winner).toBeNull();
  assertReplay(before, state);
});

it.each([0, 1, 3])(
  "uses the CardSpec recovery price %s in offers, native payment, quote and replay",
  (price) => {
    bindRecoveryPriceForTest(price);
    const f = recoveryFixture(8, 6),
      before = structuredClone(f.state),
      a = offer(f.state, "corp", (a) => a.type === "resolve_choice");
    expect(
      f.state.pendingChoice!.options.find((o) => o.id === "recover")!.metadata!
        .creditCost,
    ).toBe(price);
    expect(validateCorpAccessRecoveryQuote(a)).toMatchObject({
      complete: true,
      creditCost: price,
    });
    const ai = input(f.state, "corp"),
      dto = buildAiDecisionInputDto(ai),
      current = { ...ai, ...dto };
    const actual = current.legalActions.find((x) => x.actionId === a.actionId)!;
    expect(
      currentCorpHandArchiveChoicePrice(current, actual, ["recover"]),
    ).toEqual({ credits: price });
    expect(
      currentCorpHandArchiveChoicePrice(current, actual, ["pass"]),
    ).toEqual({ credits: 0 });
    const candidate = candidates(current).find(
      (c) => c.actionId === actual.actionId,
    )!;
    for (const selected of ["recover", "pass"] as const) {
      const invocation = {
        semanticActionType: candidate.semanticActionType,
        boundTargets: [],
        boundChoices: bindTurnPlanChoices(actual, {
          choiceId: f.state.pendingChoice!.choiceId,
          selectedOptionIds: [selected],
        })!,
        invocationKey: `recovery:${selected}`,
      };
      expect(
        boundCurrentStepProjection(current, candidate, invocation),
      ).toMatchObject({
        liquidCreditCost: selected === "recover" ? price : 0,
        boundaryKind: "engine_continuation",
      });
    }
    const after = apply(f.state, a, {
      choiceId: f.state.pendingChoice!.choiceId,
      selectedOptionIds: ["recover"],
    });
    expect(after.corp.credits).toBe(before.corp.credits - price);
    expect(after.corp.hq).toContain(f.target);
    expect(after.cardInstances[f.source]!.maintenance).toBe(true);
    assertReplay(before, after);
  },
);

it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "rejects an invalid mechanical recovery price %s",
  (price) => {
    const variant = structuredClone(cardSpec);
    variant.engine.accessHooks[0]!.cost.credits = price;
    expect(() => assertCardSpecContract(variant)).toThrow();
  },
);

it.each(["state", "source", "target", "cost", "missing"] as const)(
  "rejects drifted recovery quote %s at the real DTO boundary",
  (mode) => {
    const f = recoveryFixture(),
      i = input(f.state, "corp"),
      a = i.legalActions.find((a) => a.type === "resolve_choice")!;
    if (mode === "missing") delete a.corpAccessRecoveryQuote;
    else {
      const q = a.corpAccessRecoveryQuote!;
      if (mode === "state") q.stateVersion++;
      if (mode === "source") q.sourceCardInstanceId = "absent";
      if (mode === "target") q.targetCardInstanceId = "absent";
      if (mode === "cost") q.creditCost++;
    }
    // Current choice facts bind required quotes as well as schema-only DTO checks.
    expect(() =>
      chooseAiAction({ ...i, ...buildAiDecisionInputDto(i) }),
    ).toThrow();
  },
);
