import type { CampaignCheck } from "./campaign-review";
import { corpEconomyDevelopmentCampaigns } from "./economy-signals";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  input,
  exactHq,
  candidates,
} from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  base,
  install,
  fixture,
  run,
  apply,
  offer,
  CARD,
  corpDeck,
  assertReplay,
} from "../../../../../tests/maintenance-window/anika-pell/fixture";
import { createRemote } from "../../../../engine/src/game/state/zone-mutation";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { corpUnsuccessfulRunIncomeProfile } from "./unsuccessful-run-income";
import type { GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";

const sourceRezCost = CARD_DEFINITIONS_BY_ID[CARD]!.rezCost!;

afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState, context = input(state, "corp")) {
  const d = chooseAiAction(context);
  const a = offer(state, "corp", (a) => a.actionId === d.actionId);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(
    d.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
  ).toContainEqual(
    expect.objectContaining({
      actionId: a.actionId,
      witnessValid: true,
      selectedInLine: true,
    }),
  );
  return { d, a, after: apply(state, a, d.selectedChoices) };
}
it("binds typed conditional income through the generator and common semantics", () => {
  const h = AI_HINTS_BY_CARD.get(CARD)!;
  expect(h.effects).toContainEqual(
    expect.objectContaining({
      kind: "unsuccessful_run_economy",
      amount: 2,
      unsuccessfulRunLimit: "first_per_fort_per_runner_turn",
    }),
  );
  expect(
    corpUnsuccessfulRunIncomeProfile(CARD),
  ).toMatchObject({ credits: 2, limit: "first_per_fort_per_runner_turn" });
});
it("chooses native funded installation and rez at a defended fort, then earns only at run end", () => {
  let state = base();
  const fort = createRemote(state).id;
  const protection = install(state, 449, fort, false);
  state = protection.state;
  // Declared pre-replay board; ICE is already active before Anika setup.
  Object.assign(state.cardInstances[protection.source]!, {
    rezzed: true,
    faceup: true,
  });
  const source = [...state.corp.hq, ...state.corp.rd].find(
    (id) => state.cardInstances[id]!.definitionId === CARD,
  )!;
  exactHq(state, [source]);
  state.corp.credits = 8;
  state.corp.clicks = 3;
  const initial = structuredClone(state);
  const first = decide(state);
  expect(first.a).toMatchObject({
    type: "install_card",
    source,
    payload: { serverId: fort },
  });
  expect(first.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.economy",
  );
  const second = decide(first.after);
  expect(second.a).toMatchObject({ type: "rez_card", source });
  expect(second.d.decisionDebug?.planFirstDecision?.turnPlanning?.heads).toContainEqual(
    expect.objectContaining({
      moduleId: "corp.economy",
      semanticActionType: "economy.gain_credit",
      selectedInLine: false,
      assessment: expect.objectContaining({
        evidenceCodes: expect.arrayContaining(["corp_non_strategic_residual_capacity_use"]),
      }),
    }),
  );
  expect(second.a.costs).toEqual([{ credits: sourceRezCost }]);
  expect(second.after.corp.credits).toBe(8 - sourceRezCost);
  state = toRunnerTurnFromCorpMain(second.after);
  expect(state.corp.credits).toBe(8 - sourceRezCost);
  expect(state.cardInstances[source]!.rezzed).toBe(true);
  const started = apply(
    structuredClone(state),
    offer(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === fort),
  );
  expect(started.run?.attackedServerId).toBe(fort);
  expect(started.corp.credits).toBe(8 - sourceRezCost);
  state = run(state, fort);
  expect(state.corp.credits).toBe(8 - sourceRezCost + 2);
  assertReplay(initial, state);
});
it("declines an affordable setup on unprotected forts", () => {
  let state = base();
  const source = [...state.corp.hq, ...state.corp.rd].find(
    (id) => state.cardInstances[id]!.definitionId === CARD,
  )!;
  exactHq(state, [source]);
  state.corp.credits = 8;
  state.corp.clicks = 3;
  const choice = decide(state);
  expect(choice.a.source).not.toBe(source);
  expect(choice.after.corp.hq).toContain(source);
});
it.each([0, 1, 2])(
  "resolves automatic gain replacement natively with debt %i",
  (debt) => {
    const f = fixture(2, true, true);
    f.state.actionEconomy = {
      ...f.state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
    const initial = structuredClone(f.state);
    let state = run(f.state);
    const before = state.corp.credits;
    const first = decide(state);
    expect(
      first.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.economy");
    expect(first.d.selectedChoices).toMatchObject({
      selectedOptionIds: [debt >= 2 ? "redirect_2" : "redirect_0"],
    });
    const projected =
      first.d.decisionDebug!.planFirstDecision!.turnPlanning!.consideredLines!.find(
        (line) => line.firstActionId === first.a.actionId,
      )!;
    expect(projected.projectedEndState).toMatchObject({
      creditMinimum: first.after.corp.credits,
      creditMaximum: first.after.corp.credits,
    });
    state = first.after;
    const second = decide(state);
    state = second.after;
    expect(state.corp.credits).toBe(before + (debt >= 2 ? 0 : 4 - debt));
    expect(state.cardInstances[f.bank!]!.counters?.recurring_credit ?? 0).toBe(
      debt >= 2 ? 8 : 0,
    );
    expect(state.activeSide).toBe("runner");
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(initial, state);
  },
);

it.each([
  // Current credits, clicks, debt, pool with only basic funding, campaign offered.
  [2, 2, 0, 4, false],
  [3, 2, 0, 5, false],
  [6, 2, 0, 8, true],
  [2, 2, 1, 3, true],
  [3, 3, 0, 6, true],
  [3, 3, 2, 4, false],
] as const)(
  "preserves reachable R&D rez funding through local income setup at %i credits, %i clicks and %i debt",
  (credits, clicks, debt, available, offered) => {
    let state = base();
    const fort = createRemote(state).id;
    const protection = install(state, 449, fort, false);
    state = protection.state;
    Object.assign(state.cardInstances[protection.source]!, {
      rezzed: true,
      faceup: true,
    });
    const guard = 691;
    addCorpCardToHqForTest(state, guard, "central");
    state = install(state, guard, "rd", false).state;
    const source = [...state.corp.hq, ...state.corp.rd].find(
      (id) => state.cardInstances[id]!.definitionId === CARD,
    )!;
    exactHq(state, [source]);
    state.corp.credits = credits;
    state.corp.clicks = clicks;
    if (debt)
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    state.runner.credits = 0;
    const initial = structuredClone(state);
    const snapshot = {
      deckSnapshotId: "protected-income",
      side: "corp" as const,
      cards: [...corpDeck.cards, { id: guard, quantity: 1 }].map(
        ({ id, quantity }) => ({ cardId: id, quantity }),
      ),
    };
    const contextFor = (s: GameState) =>
      buildAiDecisionInput(s, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: snapshot,
      });
    const fund = (start: GameState) => {
      let s = structuredClone(start);
      while (s.corp.clicks > 0)
        s = apply(s, offer(s, "corp", (a) => a.type === "gain_credit"));
      assertReplay(initial, s);
      return s.corp.credits;
    };
    expect(fund(state)).toBe(available);
    // Compare the same legal setup against using all remaining basic gains.
    const action = offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === fort,
    );
    const installed = apply(structuredClone(state), action);
    const rez = offer(
      installed,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    expect(rez.costs).toEqual([{ credits: sourceRezCost }]);
    const active = apply(installed, rez);
    expect(active.corp.credits).toBe(credits - sourceRezCost);
    const after = fund(active);
    const context = contextFor(state);
    const quote = context.playerView.servers.find((s) => s.id === "rd")!
      .ice[0]!.effectiveRezCostQuote!;
    expect(quote).toMatchObject({ complete: true, finalCredits: 4 });
    if (!quote.complete) throw Error("Missing central rez price");
    expect(available < quote.finalCredits || after >= quote.finalCredits).toBe(offered);
    const checks: CampaignCheck[] = [];
    const campaigns = corpEconomyDevelopmentCampaigns(
      context, candidates(context), [], [], undefined, checks,
    );
    const check = checks.find((row) => row.action === action.actionId);
    expect(check).toMatchObject({
      site: fort, source, phase: "install", version: state.stateVersion,
      income: { cadence: "unsuccessful_run" },
      setup: { credits: sourceRezCost, clicks: 1, remainingGeneral: active.corp.credits },
      result: offered ? "campaign_admitted" : "campaign_loses_central_protection",
    });
    if (offered) {
      expect(check?.shortfall).toBeUndefined();
      expect(check?.score?.preservesMilestone).toBe(true);
      expect(check?.payback?.projectedNetCredits).toBeGreaterThan(0);
    } else {
      expect(check?.shortfall).toEqual({
        server: "rd", window: "reachable", claimCredits: 4, gap: 4 - after,
      });
      expect(check?.payback).toBeUndefined();
      expect(check?.score).toBeUndefined();
    }
    expect(
      campaigns.some(
        (campaign) =>
          campaign.kind === "develop_campaign" &&
          campaign.actionIds.includes(action.actionId),
      ),
    ).toBe(offered);
    const first = decide(state, context);
    const plan = first.d.decisionDebug!.planFirstDecision!;
    expect(plan.route).toMatchObject({
      actionId: first.a.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    if (!offered) {
      expect(first.a.source).not.toBe(source);
      expect(first.after.corp.hq).toContain(source);
      assertReplay(initial, first.after);
      return;
    }
    expect(first.a.actionId).toBe(action.actionId);
    expect(
      first.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.economy");
    const second = decide(first.after, contextFor(first.after));
    expect(second.a).toMatchObject({ type: "rez_card", source });
    expect(second.after.corp.credits).toBe(credits - sourceRezCost);
    assertReplay(initial, second.after);
  },
);
