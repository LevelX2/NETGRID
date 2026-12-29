import { dueTurnIceReserve } from "../../packages/engine/src/game/install/corp-ice-reserve-lifecycle";
import { traceBaseLinkCardImplementationQuotesForDefinition } from "../../packages/engine/src/game/trace/base-link";
import { buildAiDecisionInput } from "../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../packages/ai/src/input-dto";
import { chooseAiAction } from "../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../packages/ai/src/plans/resident-plan-portfolio-memory";
function verifyChoice(state: GameState) {
  resetResidentPlanPortfolioMemory();
  const side = state.activeSide,
    counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === side && c.instanceId !== state[side].identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "mw-choices",
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const ids = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.length !== 1) {
    throw Error("Expected one native option for the current choice");
  }
  expect(state.pendingChoice!.options.map((o) => o.id)).toContain(ids[0]);
}
import { it, expect } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../packages/engine/src/index";
import {
  apply,
  applyChoice,
  moveCorpCardToHq,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  iceReserveFixture,
  prepareIceReserve,
} from "../../packages/engine/src/test-fixtures/ice-reserve-fixture";
import { nextReserveTurn } from "../../packages/engine/src/test-fixtures/scored-ice-reserve-fixture";
import {
  materialSampleFixture,
  reachSampleOffer,
} from "../../packages/engine/src/test-fixtures/material-sample-fixture";
import { fixture, fullyBroken, counters } from "./cavitation/fixture";
import { cardImplementationForDefinitionId } from "../../packages/engine/src/card-implementations/registry";
import type { GameState } from "../../packages/shared/src/index";
import { corpBoard } from "./extension-fixture";
it("binds one advancement to a discounted normal repair and queues draw and each active gate once", () => {
  const state = corpBoard();
  const actions = (s: GameState) =>
    getLegalActions(s, "corp").filter(
      (a) => a.type === "repair_card" && a.source === "atlas",
    );
  state.cardInstances.reserve!.rezzed = false;
  expect(actions(state)).toHaveLength(0);
  state.cardInstances.reserve!.rezzed = true;
  expect(actions(state)).toHaveLength(1);
  const repair = () =>
    apply(
      state,
      "corp",
      (a) => a.type === "repair_card" && a.source === "atlas",
    );
  let s = repair();
  expect(hashState(s)).toEqual(hashState(repair()));
  expect(s.corp.credits).toBe(0);
  expect(s.cardInstances.reserve!.advancementCounters).toBe(
    state.cardInstances.reserve!.advancementCounters - 1,
  );
  expect(s.pendingChoice?.presentationKey).toBe("corp_maintenance_draw");
  verifyChoice(s);
  s = applyChoice(s, "corp", "draw");
  expect(s.corp.hq.length).toBe(state.corp.hq.length + 1);
  for (const clears of [1, 2]) {
    expect(s.pendingChoice?.presentationKey).toBe("corp_maintenance_repair");
    verifyChoice(s);
    s = applyChoice(s, "corp", "gate");
    expect(s.cardInstances.gate!.counters?.strain ?? 0).toBe(
      (state.cardInstances.gate!.counters?.strain ?? 0) - clears,
    );
  }
  expect(s.pendingChoice).toBeUndefined();
  s.cardInstances.atlas!.maintenance = true;
  s.cardInstances.gate!.counters = { strain: 1 };
  s.corp.credits = 3;
  expect(actions(s)).toHaveLength(2);
  s = apply(
    s,
    "corp",
    (a) =>
      a.type === "repair_card" && a.payload?.maintenanceReserveId === "reserve",
  );
  s = applyChoice(s, "corp", "decline");
  expect(s.pendingChoice).toBeUndefined();
});
it("prepares from HQ, waits for next start, installs outermost on existing fort", () => {
  const f = iceReserveFixture(446);
  f.state.cardInstances[f.source]!.definitionId = 1253;
  const target = moveCorpCardToHq(f.state, 491);
  let state = prepareIceReserve(f.state, f.source, target, "new_remote");
  expect(state.cardInstances[target]!.iceReserve?.preparedTurnSerial).toBe(
    state.turnSerial,
  );
  expect(dueTurnIceReserve(state, f.source)).toBe(false);
  expect(state.corp.archives).toContain(f.target);
  state = nextReserveTurn(state);
  expect(state.pendingChoice?.source).toBe("corp_start.ice_reserve");
  expect(
    state.pendingChoice?.options.some(
      (o) => o.metadata?.targetServerId === "new_remote",
    ),
  ).toBe(false);
  verifyChoice(state);
  state = applyChoice(state, "corp", "install:" + target + ":hq");
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1)).toBe(
    target,
  );
  expect(state.cardInstances[target]!.rezzed).toBe(false);
});
it("keeps Cavitation's fully broken route independent of Fremdwartung's maintenance reaction", () => {
  const f = fixture();
  f.state.runner.rig.resources.push("service");
  f.state.cardInstances.service = {
    ...f.state.cardInstances[f.source]!,
    instanceId: "service",
    definitionId: 1257,
  };
  let s = fullyBroken(f);
  s.normalMaintenanceThisTurn = {
    turnSerial: s.turnSerial!,
    controllers: ["runner"],
  };
  expect(counters(s, "service")).toHaveLength(0);
  expect(counters(s, f.source)).toHaveLength(1);
  s = apply(s, "runner", (a) => a.source === f.source);
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
});
it("installs a cheap piece of hardware before access even without strain or a heap target", () => {
  const f = materialSampleFixture();
  const start = reachSampleOffer(f);
  expect(start.run?.breach).toBeUndefined();
  const selection = applyChoice(start, "runner", "search");
  expect(selection.pendingChoice?.visibility).toBe("hidden_info_barrier");
  const done = applyChoice(selection, "runner", f.aster);
  const changes = getPlayerView(done, "corp").publicEvents.flatMap(
    (e) => e.publicPayload.maintenanceCompletionChanges ?? [],
  );
  expect(changes.map((c) => c.status)).toEqual([
    "hardware_opened",
    "hardware_searching",
    "hardware_installed",
  ]);
  expect(changes.at(-1)).toMatchObject({
    sourceDefinitionId: 1256,
    targetDefinitionId: 668,
    serverId: "r1",
  });
  expect(done.run?.breach?.serverId).toBe("r1");
});
it("binds the chip to both normal trace windows", () => {
  expect(
    traceBaseLinkCardImplementationQuotesForDefinition(1255),
  ).toMatchObject([
    {
      baseLinkValue: 1,
      creditCost: 0,
      classicLinkModifier: { creditCost: 2, linkDelta: 1 },
    },
  ]);
  expect(cardImplementationForDefinitionId(1255)?.abilities).toMatchObject([
    {
      timing: "trace_base_link_window",
      costs: [{ amount: 0 }],
      effects: [{ baseLink: 1 }],
    },
    {
      timing: "trace_post_bid_link_window",
      costs: [{ amount: 2 }],
      effects: [{ amount: 1 }],
    },
  ]);
});
