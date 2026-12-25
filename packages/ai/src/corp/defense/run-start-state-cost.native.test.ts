import { assessRunStartStateCost } from "./run-start-state-cost-assessment";
import { afterEach, expect, it, vi } from "vitest";
import * as planning from "@netgrid/cards/planning";
import * as registry from "../../../../engine/src/card-implementations/registry";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  corpDeck,
  apply,
  choose,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/atlas/fixture";
import { input } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardToGrip,
  putCorpIceCopyOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseCorpAction, chooseRunnerAction } from "../../index";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});

function native(target = 473, breaker = 629, credits = 100, count = 3) {
  let state = createGameAfterSetup({
    seed: `run-start-state-cost:${target}:${breaker}:${credits}:${count}`,
    corpDeck: {
      ...corpDeck,
      cards: [
        ...corpDeck.cards.filter((c) => c.id !== target),
        { id: target, quantity: count },
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => c.id !== breaker),
        { id: breaker, quantity: 1 },
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const targets = Array.from({ length: count }, () =>
    putCorpIceCopyOnServer(state, "rd", target),
  );
  const source = putCorpIceCopyOnServer(state, "rd", 699);
  for (const id of [...targets, source])
    Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
  state.runner.credits = 100;
  state.corp.credits = 100;
  state = toRunnerTurnFromCorpMain(state);
  moveRunnerCardToGrip(state, breaker);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source]?.definitionId === breaker,
    ),
  );
  state.runner.credits = credits;
  const initial = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  return { state, initial, source, targets };
}
function decide(state: GameState) {
  const i = input(state, "corp"),
    d = chooseCorpAction(i),
    plan = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: d.actionId,
    stateVersion: state.stateVersion,
    stepId: plan.selectedStep!.stepId,
    planInstanceId: plan.selectedStep!.planInstanceId,
  });
  return {
    i,
    d,
    after: apply(
      state,
      offer(state, "corp", (a) => a.actionId === d.actionId),
      d.selectedChoices,
    ),
  };
}
function selectedOption(d: ReturnType<typeof chooseCorpAction>): string {
  const ids = d.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.length !== 1 || typeof ids[0] !== "string")
    throw Error("Missing exact native option binding");
  return ids[0];
}

function follow(state: GameState, runnerAi = true) {
  resetResidentPlanPortfolioMemory();
  for (let n = 0; state.run && !state.run.successful && n < 100; n++) {
    if (state.pendingChoice)
      throw Error("Unexpected follow-up: " + state.pendingChoice.source);
    if (state.activeSide === "runner" && runnerAi) {
      const d = chooseRunnerAction(input(state));
      state = apply(
        state,
        offer(state, "runner", (a) => a.actionId === d.actionId),
        d.selectedChoices,
      );
    } else {
      const actions = getLegalActions(state, state.activeSide);
      const a =
        actions.find((a) => a.type === "decline_rez") ??
        actions.find((a) => a.type === "continue_run");
      if (!a) throw Error("Missing native continuation");
      state = apply(state, a);
    }
  }
  return state;
}

it("keeps the only unbreakable wall instead of opening access to a visible Decoder", () => {
  const f = native(),
    hash = hashState(f.state),
    r = decide(f.state);
  expect(r.d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(hashState(f.state)).toBe(hash);
  const option = r.i.playerView.pendingChoice!.options.find(
    (o) => o.corpRunStartOptionQuote,
  )!;
  expect(option.corpRunStartOptionQuote).toMatchObject({
    complete: true,
    sourceCardInstanceId: f.source,
    strengthBonus: 3,
  });
  expect(buildAiDecisionInputDto(r.i).playerView.pendingChoice).toEqual(
    r.i.playerView.pendingChoice,
  );
  const pass = follow(r.after, false),
    use = follow(choose(f.state, option.id));
  expect(pass.run).toBeUndefined();
  expect(use.run?.successful).toBe(true);
  assertReplay(f.initial, pass);
  assertReplay(f.initial, use);
});

it("overloads only when the complete known wall path becomes unaffordable, then really stops it", () => {
  const f = native(491, 630, 14),
    r = decide(f.state);
  expect(selectedOption(r.d)).toMatch(/^ice_strength_/);
  const use = follow(r.after),
    pass = follow(choose(f.state, "pass"));
  expect(use.run?.successful ?? false).toBe(false);
  expect(pass.run?.successful).toBe(true);
  expect(r.after.cardInstances[f.source]!.maintenance).toBe(true);
  assertReplay(f.initial, use);
  assertReplay(f.initial, pass);
});

it("declines the same source transition when it decreases the whole path's price", () => {
  const f = native(491, 630, 14, 1),
    r = decide(f.state);
  expect(r.d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(r.after.cardInstances[f.source]!.maintenance).not.toBe(true);
});

it("uses a different declared strength amount through the same Engine and Defense owners", () => {
  // Synthetic change to the declared amount, with otherwise native rules/actions.
  const originalEngine = registry.cardImplementationForDefinitionId;
  const originalPlanning = planning.planningCardByDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const c = originalEngine(id);
      return id === 699 && c
        ? {
            ...c,
            fortRunWindows: c.fortRunWindows!.map((w) => ({ ...w, amount: 1 })),
          }
        : c;
    },
  );
  vi.spyOn(planning, "planningCardByDefinitionId").mockImplementation((id) => {
    const c = originalPlanning(id);
    return id === 699 && c
      ? {
          ...c,
          engine: {
            ...c.engine,
            fortRunWindows: c.engine.fortRunWindows!.map((w) => ({
              ...w,
              amount: 1,
            })),
          },
        }
      : c;
  });
  const f = native(491, 630, 14),
    r = decide(f.state);
  expect(
    r.i.playerView.pendingChoice!.options.find(
      (o) => o.corpRunStartOptionQuote,
    )!.corpRunStartOptionQuote?.strengthBonus,
  ).toBe(1);
  expect(r.d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  const use = choose(
    f.state,
    r.i.playerView.pendingChoice!.options.find(
      (o) => o.corpRunStartOptionQuote,
    )!.id,
  );
  const bonuses = use.run!.runIceStrengthBonuses!;
  expect(bonuses).toHaveLength(1);
  expect(bonuses[0]).toMatchObject({
    sourceCardInstanceId: f.source,
    targetFortId: "rd",
    runId: use.run!.runId,
    amount: 1,
  });
  expect(use.cardInstances[f.source]!.maintenance).toBe(true);
  assertReplay(f.initial, use);
});

it.each(["missing", "version", "action", "before", "target"])(
  "fails closed on %s drift of the option projection",
  (field) => {
    const f = native(491, 630, 14),
      i = input(f.state, "corp"),
      o = i.playerView.pendingChoice!.options.find(
        (o) => o.corpRunStartOptionQuote,
      )!;
    const q = o.corpRunStartOptionQuote!;
    if (field === "missing") delete o.corpRunStartOptionQuote;
    if (field === "version") q.stateVersion--;
    if (field === "action") q.actionId += "_stale";
    if (field === "target") q.targetCardIds = [];
    if (field === "before" && q.complete)
      q.before.servers.find((s) => s.id === "rd")!.ice.at(-1)!.maintenance =
        true;
    expect(() => chooseCorpAction(buildAiDecisionInputDto(i))).toThrow();
  },
);

it("keeps unknown future rez branches explicit and actor-private projections off offers and events", () => {
  const f = native(491, 630, 14);
  Object.assign(f.state.cardInstances[f.targets[0]!]!, {
    rezzed: false,
    faceup: false,
  });
  const i = input(f.state, "corp"),
    r = decide(f.state);
  expect(
    assessRunStartStateCost(
      i,
      i.playerView.pendingChoice!.options.find(
        (o) => o.corpRunStartOptionQuote,
      )!,
    ),
  ).toMatchObject({ known: false, reason: "future_rez_unresolved" });
  expect(r.d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("corpRunStartOptionQuote");
  expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
    "corpRunStartOptionQuote",
  );
  expect(JSON.stringify(i.playerView.publicEvents)).not.toContain(
    "corpRunStartOptionQuote",
  );
});

it("does not mistake an unchanged unrelated unknown fort for a cost of the selected option", () => {
  const f = native(491, 630, 14);
  const other = putCorpIceCopyOnServer(f.state, "hq", 622);
  Object.assign(f.state.cardInstances[other]!, {
    rezzed: false,
    faceup: false,
  });
  const initial = structuredClone(f.state),
    r = decide(f.state);
  expect(selectedOption(r.d)).toMatch(/^ice_strength_/);
  assertReplay(initial, r.after);
});
