import { afterEach, expect, it, vi } from "vitest";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import * as engineCards from "@netgrid/cards/engine";
import * as planningCards from "@netgrid/cards/planning";
import { chooseRunnerAction } from "../../index";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { validatePrivateRdOrderQuote } from "../../actions/private-rd-order-quote";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import {
  fixture,
  apply,
  addRunnerCard,
  assertReplay,
} from "../../../../../tests/maintenance-window/index-tampering/fixture";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import type { GameState } from "@netgrid/shared";
import { mockOnPlayEffects } from "../../../../engine/src/test-fixtures/mock-on-play-effects";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "native-private-order",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function setup(
  defs: number[],
  interfaces = 0,
  protection = false,
  handBuffer = 0,
) {
  const f = fixture(interfaces);
  if (protection)
    for (let n = 0; n < 2; n++) {
      const id = `prevention_${n}`;
      addRunnerCard(f.state, 193, id);
      f.state = apply(
        f.state,
        getLegalActions(f.state, "runner").find(
          (a) => a.type === "install_card" && a.source === id,
        )!,
      );
    }
  const prefix = defs.map((definitionId, n) => {
    const id = `known_prefix_${n}`;
    f.state.cardInstances[id] = {
      instanceId: id,
      definitionId,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    return id;
  });
  f.state.corp.rd = [...prefix, ...f.state.corp.rd];
  for (const id of f.state.runner.grip.filter((id) => id !== f.id)) {
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.state.runner.grip = [f.id];
  f.state.runner.clicks = 1;
  for (let n = 0; n < handBuffer; n++) {
    const id = f.state.runner.stack.shift()!;
    f.state.runner.grip.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  return { ...f, prefix };
}
function reach(f: ReturnType<typeof setup>) {
  let state = f.state,
    root: string | undefined;
  for (let n = 0; n < 14; n++) {
    if (
      state.pendingChoice?.source.startsWith(
        "pre_access.top_rd_reorder_prefix:",
      )
    )
      return { state, root };
    const pass = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez",
    );
    if (pass) {
      state = apply(state, pass);
      continue;
    }
    const i = input(state),
      d = chooseRunnerAction(i),
      a = i.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    if (n === 0) {
      expect(a.type).toBe("play_event");
      expect(a.source).toBe(f.id);
      root = d.decisionDebug?.planFirstDecision?.rootPlanInstanceId;
    }
    state = apply(state, a, d.selectedChoices);
  }
  throw Error("No native private prefix");
}
function choose(state: GameState, root: string | undefined) {
  const i = input(state),
    before = hashState(state),
    d = chooseRunnerAction(i),
    a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(hashState(state)).toBe(before);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const pf = d.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(pf.rootPlanInstanceId).toBe(root);
  expect(pf.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  const order = d.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(order) || order.some((id) => typeof id !== "string"))
    throw Error("No complete native private order");
  const options = i.playerView.pendingChoice!.options;
  for (const option of state.pendingChoice!.options)
    expect(JSON.stringify(i)).not.toContain(JSON.stringify(option.id));
  return {
    i,
    d,
    a,
    order: order.map(id => state.pendingChoice!.options[options.findIndex(o => o.id === id)]!.id),
    after: apply(state, a, d.selectedChoices),
  };
}
function finish(state: GameState) {
  for (let n = 0; n < 24 && state.run && !state.winner; n++) {
    const i = input(state),
      d = chooseRunnerAction(i),
      a = i.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    state = apply(state, a, d.selectedChoices);
  }
  return state;
}
function price(id: number, amount: number) {
  const original = implementations.cardImplementationForDefinitionId;
  const card = original(id)!;
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((def) =>
    def === id
      ? {
          ...card,
          selfStealCosts: [
            {
              kind: "current_access_self_steal_cost",
              amount,
              sourceZones: ["installed", "hq", "rd", "archives"],
              visibility: "hidden_info_barrier",
            },
          ],
        }
      : original(def),
  );
}

it.each([false, true])(
  "orders known lethal damage against the actual installed prevention (protected: %s)",
  (protectedSource) => {
    const f = setup([62, 415, 596], 0, protectedSource),
      r = reach(f),
      before = structuredClone(r.state);
    const c = choose(r.state, r.root),
      ids = c.order;
    expect(ids[0]).toBe(f.prefix[protectedSource ? 0 : 1]);
    const after = finish(c.after);
    expect(after.winner).not.toBe("corp");
    expect(after.runner.scoreArea).toContain(f.prefix[protectedSource ? 0 : 1]);
    assertReplay(before, after);
  },
);

it.each([0, 20, 30])(
  "uses native self-steal price %s rather than printed agenda points alone",
  (cost) => {
    price(432, cost);
    const f = setup([432, 415, 596]),
      r = reach(f),
      before = structuredClone(r.state),
      c = choose(r.state, r.root);
    expect(c.order[0]).toBe(f.prefix[cost <= 28 ? 0 : 1]);
    const after = finish(c.after);
    expect(after.runner.scoreArea).toContain(f.prefix[cost <= 28 ? 0 : 1]);
    expect(after.runner.credits).toBe(cost <= 28 ? 28 - cost : 28);
    assertReplay(before, after);
  },
);

it.each([579, 568])("orders the visible prefix before an unknown root without using its identity (%s)", (definition) => {
  const f = setup([449, 432, 456]);
  const hidden = addRezzedCorpRootForTest(f.state, definition, "rd", "private-order");
  f.state.cardInstances[hidden]!.faceup = false;
  f.state.cardInstances[hidden]!.rezzed = false;
  const r = reach(f);
  const c = choose(r.state, r.root);
  expect(c.i.playerView.servers.find(s => s.id === "rd")!.root[0]!.known).toBe(false);
  expect(c.order[0]).toBe(f.prefix[1]);
  expect(c.after.corp.rd.slice(0, 3)).toEqual(c.order);
  expect(c.a.runnerPrivateRdOrderQuote).toMatchObject({
    complete: true, outcomes: expect.arrayContaining([
      expect.objectContaining({ result: {kind: "unknown", reason: "unknown_access"} }),
    ]),
  });
  assertReplay(f.state, c.after);
});

it("orders visible F&E agendas after a known root choice whose every branch reaches a hidden root", () => {
  const f = setup([449, 432, 456]);
  const visible = addRezzedCorpRootForTest(f.state, 128, "rd", "known-first");
  const hidden = addRezzedCorpRootForTest(f.state, 579, "rd", "hidden-next");
  f.state.cardInstances[hidden]!.faceup = false;
  f.state.cardInstances[hidden]!.rezzed = false;
  const r = reach(f);
  const c = choose(r.state, r.root);
  expect(c.i.playerView.servers.find((s) => s.id === "rd")!.root).toEqual([
    expect.objectContaining({ instanceId: r.state.cardInstances[visible]!.publicInstallation, known: true }),
    expect.objectContaining({ known: false }),
  ]);
  const q = c.a.runnerPrivateRdOrderQuote;
  const stopped = { kind: "unknown", reason: "unknown_access" };
  expect(q).toMatchObject({ complete: true, knownAccessCount: 1 });
  if (!q?.complete) throw Error("No complete native quote");
  expect(q.outcomes).toHaveLength(3);
  for (const { result } of q.outcomes)
    expect(result).toEqual({
      kind: "runner_choice",
      children: [{ kind: "runner_choice", children: [stopped, stopped] }],
    });
  expect(c.order[0]).toBe(f.prefix[1]);
  expect(c.after.corp.rd.slice(0, 3)).toEqual(c.order);
  expect(c.after.runner.credits).toBe(r.state.runner.credits);
  expect(c.after.runner.scoreArea).toEqual(r.state.runner.scoreArea);
  assertReplay(r.state, c.after);

  // The exception must not claim any payoff beyond an actual response boundary.
  resetResidentPlanPortfolioMemory();
  const a = structuredClone(c.a);
  const altered = a.runnerPrivateRdOrderQuote;
  if (!altered?.complete) throw Error("No complete native quote");
  altered.outcomes[0]!.result = { kind: "unknown", reason: "response_window" };
  expect(() => chooseRunnerAction({ ...c.i, legalActions: [a] })).toThrow(
    "engine_quote_contract_failed",
  );
});

it.each([false, true])("orders only the visible prefix before a Corp response, then resumes access (agenda: %s)", (agenda) => {
  const f = setup(agenda ? [449, 432, 456] : [729, 690, 691]);
  addRezzedCorpRootForTest(f.state, 695, "r1", "nemesis");
  const r = reach(f);
  // Start the replay at the passed ICE, before the mandatory permutation.
  const ice = addRezzedCorpIceForTest(r.state, 704, "rd", "passed");
  const before = structuredClone(r.state);
  const c = choose(r.state, r.root);
  expect(c.a.runnerPrivateRdOrderQuote).toMatchObject({
    complete: false, reason: "response_before_known_access",
  });
  expect(c.d.decisionDebug!.planFirstDecision!.leafExecutorInstanceId)
    .toBe(c.d.decisionDebug!.planFirstDecision!.selectedStep!.planInstanceId);
  expect(c.order[0]).toBe(f.prefix[agenda ? 1 : 0]);
  if (!agenda) expect(c.order).toEqual(f.prefix);
  expect(c.after.corp.rd.slice(0, 3)).toEqual(c.order);
  expect(c.after.pendingChoice).toMatchObject({ side: "corp", source: "successful_run.corp_ice_strain" });
  expect(c.after.runner.scoreArea).toEqual(before.runner.scoreArea);
  const response = getLegalActions(c.after, "corp").find(a => a.type === "resolve_choice")!;
  const resumed = apply(c.after, response, {
    choiceId: c.after.pendingChoice!.choiceId,
    selectedOptionIds: [`credit:${ice}`],
  });
  expect(resumed.runner.credits).toBe(before.runner.credits - 2);
  const after = finish(resumed);
  if (agenda) expect(after.runner.scoreArea).toContain(f.prefix[1]);
  assertReplay(before, after);
  const altered = structuredClone(c.a);
  const quote = altered.runnerPrivateRdOrderQuote!;
  if (quote.complete) throw Error("Expected response boundary");
  quote.reason = "projection_budget";
  resetResidentPlanPortfolioMemory();
  expect(() => chooseRunnerAction({ ...c.i, legalActions: [altered] })).toThrow("engine_quote_contract_failed");
});

it("keeps every possible nonlethal damage discard as chance rather than predicting the hidden RNG", () => {
  const f = setup([62, 415, 596], 0, false, 2),
    r = reach(f),
    before = structuredClone(r.state);
  const held = [...before.runner.grip];
  expect(held).toHaveLength(2);
  const c = choose(r.state, r.root),
    q = c.a.runnerPrivateRdOrderQuote!;
  expect(c.order[0]).toBe(f.prefix[0]);
  expect(JSON.stringify(q)).toContain('"chance"');
  expect(JSON.stringify(q)).not.toContain('"randomDrawRecords"');
  for (const id of held) expect(JSON.stringify(q)).not.toContain(id);
  const after = finish(c.after);
  expect(after.runner.scoreArea).toContain(f.prefix[0]);
  expect(after.winner).not.toBe("corp");
  assertReplay(before, after);
});

it("keeps multiaccess credits together and secures the valuable affordable agenda first", () => {
  const original = implementations.cardImplementationForDefinitionId;
  const variants = new Map(
    [432, 415].map((id) => [
      id,
      {
        ...original(id)!,
        selfStealCosts: [
          {
            kind: "current_access_self_steal_cost" as const,
            amount: id === 432 ? 20 : 15,
            sourceZones: ["installed", "hq", "rd", "archives"] as const,
            visibility: "hidden_info_barrier" as const,
          },
        ],
      },
    ]),
  );
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((id) => variants.get(id) ?? original(id));
  const f = setup([415, 432, 596], 1),
    r = reach(f),
    before = structuredClone(r.state),
    c = choose(r.state, r.root);
  expect(c.order[0]).toBe(f.prefix[1]);
  const after = finish(c.after);
  expect(after.runner.scoreArea).toContain(f.prefix[1]);
  expect(after.runner.scoreArea).not.toContain(f.prefix[0]);
  expect(after.runner.credits).toBe(before.runner.credits - 20);
  assertReplay(before, after);
});

it("does not reuse exhausted prevention for the second known multiaccess", () => {
  const f = setup([62, 62, 415], 1, true),
    r = reach(f),
    before = structuredClone(r.state),
    c = choose(r.state, r.root);
  expect(c.order.slice(0, 2)).toEqual([f.prefix[0], f.prefix[2]]);
  const after = finish(c.after);
  expect(after.winner).not.toBe("corp");
  expect(after.runner.scoreArea).toEqual(
    expect.arrayContaining([f.prefix[0], f.prefix[2]]),
  );
  expect(after.runner.scoreArea).not.toContain(f.prefix[1]);
  assertReplay(before, after);
});

it.each([1, 2, 4])(
  "carries the declared private prefix parameter %s through Engine, planning and choice",
  (count) => {
    mockOnPlayEffects(685, (effects) =>
      effects.map((effect) =>
        effect.kind === "make_run"
          ? { ...effect, successfulRunRdTopReorderCount: count }
          : effect,
      ),
    );
    const e = engineCards.engineCardByDefinitionId,
      p = planningCards.planningCardByDefinitionId,
      r = implementations.cardImplementationForDefinitionId;
    const withCount = <
      T extends {
        readonly abilities?: readonly {
          readonly kind: string;
          readonly effects?: readonly { readonly kind: string }[];
        }[];
      },
    >(
      engine: T,
    ): T => {
      const variant = structuredClone(engine);
      for (const ability of variant.abilities ?? [])
        if (ability.kind === "on_play")
          for (const effect of ability.effects ?? [])
            if (effect.kind === "make_run")
              Reflect.set(effect, "successfulRunRdTopReorderCount", count);
      return variant;
    };
    const ie = withCount(e(685)!.engine),
      ip = withCount(p(685)!.engine),
      ir = withCount(r(685)!);
    vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation(
      (id) => (id === 685 ? { ...e(685)!, engine: ie } : e(id)),
    );
    vi.spyOn(planningCards, "planningCardByDefinitionId").mockImplementation(
      (id) => (id === 685 ? { ...p(685)!, engine: ip } : p(id)),
    );
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) => (id === 685 ? ir : r(id)));
    const f = setup([596, 415, 432, 596], count - 1),
      reached = reach(f),
      c = choose(reached.state, reached.root);
    expect(reached.state.pendingChoice!.options).toHaveLength(count);
    expect(c.order).toHaveLength(count);
    if (count === 1)
      expect(c.a.runnerPrivateRdOrderQuote).toMatchObject({
        complete: false,
        reason: "not_required_single_order",
      });
    else
      expect(c.a.runnerPrivateRdOrderQuote).toMatchObject({
        complete: true,
        knownAccessCount: count,
      });
    assertReplay(reached.state, c.after);
  },
);

it.each(["version", "run", "source", "options", "price", "extra", "outcome"])(
  "rejects stale or forged private outcomes: %s",
  (kind) => {
    const f = setup([432, 415, 596]),
      r = reach(f),
      i = input(r.state);
    const a = structuredClone(
        i.legalActions.find((a) => a.type === "resolve_choice")!,
      ),
      q = a.runnerPrivateRdOrderQuote!;
    if (kind === "version") q.stateVersion++;
    if (kind === "run") q.runId = -1;
    if (kind === "source") q.sourceCardInstanceId = "foreign";
    if (kind === "options") q.optionIds[0] = "foreign";
    if (kind === "price") q.creditsBefore = -1;
    if (kind === "extra") Reflect.set(q, "hiddenDeck", ["secret"]);
    if (kind === "outcome" && q.complete) {
      let node = q.outcomes[0]!.result;
      while (node.kind === "runner_choice" || node.kind === "chance")
        node = node.children[0]!;
      if (node.kind === "outcome") node.agendaPointsAfter = NaN;
    }
    if (kind === "source")
      expect(() => chooseRunnerAction({ ...i, legalActions: [a] })).toThrow(
        "engine_quote_contract_failed",
      );
    else
      expect(() => validatePrivateRdOrderQuote(a)).toThrow(
        "engine_quote_contract_failed",
      );
  },
);

it("keeps unseen tails and sampled future draws out of the private facts and ordinary offers", () => {
  const f = setup([432, 415, 596]),
    r = reach(f),
    before = hashState(r.state),
    first = input(r.state);
  const variant = structuredClone(r.state);
  for (const id of variant.corp.rd.slice(3))
    variant.cardInstances[id]!.definitionId = 596;
  const second = input(variant);
  expect(second.legalActions).toEqual(first.legalActions);
  for (const side of ["runner", "corp"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(r.state, side))),
    ).not.toContain("runnerPrivateRdOrderQuote");
  expect(hashState(r.state)).toBe(before);
  const a = first.legalActions.find((a) => a.type === "resolve_choice")!;
  expect(a.runnerPrivateRdOrderQuote!.complete).toBe(true);
});
