import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { planningCardFactsByDefinitionId } from "../../../packages/cards/src/planning";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { afterEach, expect, it, vi } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  buildMatchPlayerOffer,
} from "../../../packages/engine/src/index";
import { apply, assertReplay, offer } from "../repair-reactive-group/fixture";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { currentContinuingPostPassDerezFacts } from "../../../packages/ai/src/actions/post-pass-derez-facts";
import { validatePostPassDerezQuote } from "../../../packages/ai/src/actions/post-pass-derez-quote";
import {
  continuingPostBreakDerezProfile,
  continuingPostBreakDerezRepairProfile,
} from "../../../packages/ai/src/run-analysis/post-break-derez-profile";
import { payMaintenanceEntryCost } from "../../../packages/engine/src/game/state/maintenance-state";
import * as registry from "../../../packages/engine/src/card-implementations/registry";

import { postPassDerezFixture as fixture } from "./quote-fixture";

afterEach(() => vi.restoreAllMocks());

it.each([686, 37])(
  "quotes the complete native source %s transition and relative strength/damage without changing state",
  (sourceDefinitionId) => {
    const f = fixture(sourceDefinitionId),
      before = structuredClone(f.state),
      hash = hashState(f.state);
    const input = buildAiDecisionInput(f.state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: f.snapshot,
    });
    const dto = buildAiDecisionInputDto(input);
    const action = dto.legalActions.find(
      (a) => a.actionId === f.action.actionId,
    )!;
    const facts = currentContinuingPostPassDerezFacts(
      { ...input, ...dto },
      action,
    )!;
    expect(facts).toBeDefined();
    expect(facts.sourceTrashed).toBe(sourceDefinitionId === 37);
    expect(facts.quote).toMatchObject({
      complete: true,
      context: "current_post_pass",
      runId: f.state.run!.runId,
    });
    const q = facts.quote;
    if (!q.complete || !q.outcomes[0]?.complete)
      throw Error("Missing exact transition");
    const beforeInner = q.prepared.servers.find((s) => s.id === "hq")!.ice[0]!;
    const afterInner = q.outcomes[0].after.servers.find((s) => s.id === "hq")!
      .ice[0]!;
    expect(beforeInner.effectiveRunQuote?.effectiveStrength).toBe(1);
    expect(afterInner.effectiveRunQuote?.effectiveStrength).toBe(0);
    expect(beforeInner.effectiveRunQuote?.subroutines[0]?.amount).toBe(1);
    expect(afterInner.effectiveRunQuote?.subroutines[0]?.amount).toBe(0);
    expect(hashState(f.state)).toBe(hash);
    const after = apply(f.state, f.action),
      actual = getPlayerView(after, "runner");
    expect(after.run?.runId).toBe(before.run!.runId);
    expect(actual.own.credits).toBe(q.outcomes[0].after.own.credits);
    expect(actual.own.memoryUsed).toBe(q.outcomes[0].after.own.memoryUsed);
    expect(actual.own.rig?.map((c) => c.instanceId)).toEqual(
      q.outcomes[0].after.own.rig?.map((c) => c.instanceId),
    );
    expect(
      actual.servers.find((s) => s.id === "hq")!.ice[0]!.effectiveRunQuote,
    ).toEqual(afterInner.effectiveRunQuote);
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(before, "runner"))),
    ).not.toContain("runnerPostPassDerezQuote");
    expect(JSON.stringify(getPlayerView(before, "corp"))).not.toContain(
      "runnerPostPassDerezQuote",
    );
    expect(JSON.stringify(dto)).not.toMatch(/"cardInstances"|"privatePayload"/);
    assertReplay(before, after);
  },
);

it("prices the rig after self-trash, including a hosted breaker and released MU", () => {
  const f = fixture(37, true),
    q = f.action.runnerPostPassDerezQuote!;
  if (!q.complete || !q.outcomes[0]?.complete)
    throw Error("Missing exact transition");
  const after = q.outcomes[0].after;
  expect(after.own.rig?.map((c) => c.instanceId)).not.toContain(f.source);
  expect(after.own.rig?.map((c) => c.instanceId)).not.toContain(f.breaker);
  const applied = apply(f.state, f.action);
  expect(applied.runner.heap).toEqual(
    expect.arrayContaining([f.source, f.breaker]),
  );
  expect(applied.runner.memoryUsed).toBe(after.own.memoryUsed);
  assertReplay(f.state, applied);
});

it("rejects stale action, run, capability, target, cost and missing current quotes", () => {
  const f = fixture(686);
  for (const mutate of [
    (a: typeof f.action) => {
      a.runnerPostPassDerezQuote!.actionId += ".stale";
    },
    (a: typeof f.action) => {
      a.runnerPostPassDerezQuote!.runId = null;
    },
    (a: typeof f.action) => {
      a.runnerPostPassDerezQuote!.capabilityId += 1;
    },
    (a: typeof f.action) => {
      a.runnerPostPassDerezQuote!.stateVersion -= 1;
    },
    (a: typeof f.action) => {
      const q = a.runnerPostPassDerezQuote!;
      if (q.complete) q.outcomes[0]!.targetIceId = f.inner;
    },
    (a: typeof f.action) => {
      const q = a.runnerPostPassDerezQuote!;
      if (q.cost.kind === "credit") q.cost.amount += 1;
    },
    (a: typeof f.action) => {
      delete a.runnerPostPassDerezQuote;
    },
  ]) {
    const action = structuredClone(f.action);
    mutate(action);
    expect(() => validatePostPassDerezQuote(action)).toThrow(
      "engine_quote_contract_failed",
    );
  }
});

it.each([0, 5])(
  "uses the parameterized native credit/maintenance price %s without changing the quote rule",
  (amount) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        if (
          id !== 686 ||
          impl?.runnerUtilityLongtail?.kind !== "derez_fully_broken_passed_ice"
        )
          return impl;
        return {
          ...impl,
          runnerUtilityLongtail: {
            ...impl.runnerUtilityLongtail,
            cost: { kind: "credit", amount, enterMaintenance: true },
          },
        };
      },
    );
    const f = fixture(686),
      q = f.action.runnerPostPassDerezQuote!;
    if (!q.complete || !q.outcomes[0]?.complete)
      throw Error("Missing exact transition");
    expect(q.cost).toEqual({ kind: "credit", amount, enterMaintenance: true });
    expect(q.outcomes[0].after.own.credits).toBe(
      f.state.runner.credits - amount,
    );
    const after = apply(f.state, f.action);
    expect(after.runner.credits).toBe(q.outcomes[0].after.own.credits);
    expect(after.cardInstances[f.source]!.maintenance).toBe(true);
    assertReplay(f.state, after);
  },
);

it("recognizes both cost forms while limiting ordinary repair to maintenance", () => {
  expect(continuingPostBreakDerezProfile(37)?.cost).toEqual({
    kind: "trash_source",
  });
  expect(continuingPostBreakDerezRepairProfile(37)).toBeUndefined();
  expect(continuingPostBreakDerezProfile(686)?.cost).toEqual({
    kind: "credit",
    amount: 2,
    enterMaintenance: true,
  });
  expect(continuingPostBreakDerezRepairProfile(686)).toBeDefined();
});

it.each(["install", "repair"] as const)(
  "derives relative remaining ICE after the actual %s preparation and conditional source cost",
  (context) => {
    const f = fixture(686);
    let state =
      context === "install" ? f.preparationState : structuredClone(f.bookmark);
    Object.assign(state.cardInstances[f.outer]!, {
      rezzed: true,
      faceup: true,
    });
    if (context === "repair") payMaintenanceEntryCost(state, f.source);
    const before = structuredClone(state),
      hash = hashState(state);
    const action = offer(
      state,
      "runner",
      (a) =>
        a.source === f.source &&
        a.type === (context === "install" ? "install_card" : "repair_card") &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    );
    const q = validatePostPassDerezQuote(action)!;
    if (!q.complete) throw Error("Missing prepared board");
    const outcome = q.outcomes.find((o) => o.targetIceId === f.outer)!;
    if (!outcome.complete) throw Error("Missing conditional board");
    expect(q.context).toBe(
      context === "install" ? "prepare_install" : "prepare_repair",
    );
    expect(q.condition).toBe(
      "same_prepared_board_after_conditional_full_break_and_source_cost",
    );
    expect(q.runId).toBeNull();
    expect(
      q.prepared.servers.find((s) => s.id === "hq")!.ice[0]!.effectiveRunQuote
        ?.effectiveStrength,
    ).toBe(1);
    expect(
      outcome.after.servers.find((s) => s.id === "hq")!.ice[0]!
        .effectiveRunQuote?.effectiveStrength,
    ).toBe(0);
    const after = apply(state, action),
      actual = getPlayerView(after, "runner");
    expect(q.prepared.own.credits).toBe(actual.own.credits);
    expect(q.prepared.own.rig?.map((c) => c.instanceId)).toEqual(
      actual.own.rig?.map((c) => c.instanceId),
    );
    expect(hashState(state)).toBe(hash);
    expect(after.run).toBeUndefined();
    assertReplay(before, after);
  },
);

it.each([686, 37])(
  "recomputes passive hand and memory capacity after source cost %s",
  (sourceDefinitionId) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        if (id !== sourceDefinitionId || !impl) return impl;
        return {
          ...impl,
          modifiers: [
            {
              kind: "hand_size",
              operation: "increase",
              amount: 2,
              activeWhile: "installed",
              sourceZone: "runner_installed",
              side: "runner",
              visibility: "public",
            },
            {
              kind: "memory_units",
              operation: "increase",
              amount: 2,
              activeWhile: "installed",
              sourceZone: "runner_installed",
              side: "runner",
              visibility: "public",
            },
          ],
        };
      },
    );
    const f = fixture(sourceDefinitionId),
      q = f.action.runnerPostPassDerezQuote!;
    if (!q.complete || !q.outcomes[0]?.complete)
      throw Error("Missing exact transition");
    const after = q.outcomes[0].after;
    expect(after.own.maxHandSize).toBe(q.prepared.own.maxHandSize - 2);
    expect(after.own.memoryLimit).toBe(q.prepared.own.memoryLimit! - 2);
    const actual = getPlayerView(apply(f.state, f.action), "runner");
    expect(actual.own.maxHandSize).toBe(after.own.maxHandSize);
    expect(actual.own.memoryLimit).toBe(after.own.memoryLimit);
  },
);

it("preserves bound known-agenda prices in the projected board and rejects a stale price", () => {
  const f=fixture(686);
  const agendaDefinition=Object.values(f.state.cardInstances).find(c=>
    c.owner==="corp" && planningCardFactsByDefinitionId(c.definitionId)?.type==="agenda")!.definitionId;
  const agenda=putCorpRootInRemote(f.state,agendaDefinition);
  f.state.cardInstances[agenda]!.faceup=true;
  const input=buildAiDecisionInput(f.state,"runner",{difficulty:"hard",ownDeckSnapshot:f.snapshot});
  const dto=buildAiDecisionInputDto(input);
  const action=dto.legalActions.find(a=>a.source===f.source && a.type==="trigger_ability")!;
  const q=action.runnerPostPassDerezQuote!;
  if(!q.complete || !q.outcomes[0]?.complete) throw Error("Missing exact transition");
  expect(f.state.corp.servers.find(s => s.id === "r1")!.root).toContain(agenda);
  const agendaRef = publicInstallationOf(f.state, agenda);
  for(const board of [q.prepared,q.outcomes[0].after]) {
    const card = board.servers.find(s=>s.id==="r1")!.root.find(c => c.instanceId === agendaRef)!;
    expect(card).toMatchObject({known: true, definitionId: agendaDefinition});
    expect(card.effectiveStealCostQuote).toMatchObject({
      stateVersion:f.state.stateVersion,serverId:"r1",agendaInstanceId:agendaRef,complete:true,
    });
  }
  const malformed=structuredClone(input);
  const current=malformed.legalActions.find(a=>a.actionId===action.actionId)!.runnerPostPassDerezQuote!;
  if(!current.complete) throw Error("Missing current quote");
  current.prepared.servers.find(s=>s.id==="r1")!.root.find(c=>c.instanceId===agendaRef)!.effectiveStealCostQuote!.stateVersion--;
  expect(()=>buildAiDecisionInputDto(malformed)).toThrow("Invalid Engine installed agenda steal-cost quote.");
});
