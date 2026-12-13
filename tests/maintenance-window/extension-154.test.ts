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
  expect(state.pendingChoice!.options.map((o) => o.id)).toContain(
    decision.selectedChoices?.selectedOptionIds?.[0],
  );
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
  toRunnerTurnFromCorpMain,
  moveCorpCardToHq,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  iceReserveFixture,
  prepareIceReserve,
} from "../../packages/engine/src/test-fixtures/ice-reserve-fixture";
import { nextReserveTurn } from "../../packages/engine/src/test-fixtures/scored-ice-reserve-fixture";
import {
  addSparePartRunEvent,
  playSparePartRun,
} from "../../packages/engine/src/test-fixtures/spare-part-return-fixture";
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
  expect(s.cardInstances.reserve!.advancementCounters).toBe(1);
  expect(s.pendingChoice?.presentationKey).toBe("corp_maintenance_draw");
  verifyChoice(s);
  s = applyChoice(s, "corp", "draw");
  expect(s.corp.hq.length).toBe(state.corp.hq.length + 1);
  for (const n of [1, 0]) {
    expect(s.pendingChoice?.presentationKey).toBe("corp_maintenance_repair");
    verifyChoice(s);
    s = applyChoice(s, "corp", "gate");
    expect(s.cardInstances.gate!.counters?.strain ?? 0).toBe(n);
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
it("offers the free post-pass counter only after maintenance and independently of Cavitation", () => {
  const f = fixture();
  f.state.runner.rig.resources.push("service");
  f.state.cardInstances.service = {
    ...f.state.cardInstances[f.source]!,
    instanceId: "service",
    definitionId: 1257,
  };
  let s = fullyBroken(f);
  expect(counters(s, "service")).toHaveLength(0);
  s.normalMaintenanceThisTurn = {
    turnSerial: s.turnSerial!,
    controllers: ["runner"],
  };
  const cost = s.runner.credits;
  expect(counters(s, "service")).toHaveLength(1);
  s = apply(s, "runner", (a) => a.source === "service");
  expect(s.runner.credits).toBe(cost);
  expect(counters(s, "service")).toHaveLength(0);
  expect(counters(s, f.source)).toHaveLength(1);
  s = apply(s, "runner", (a) => a.source === f.source);
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(3);
});
it.each([true, false])(
  "returns only face-up hardware before access on a strained remote (%s)",
  (strained) => {
    const start = corpBoard();
    start.corp.servers.at(-1)!.ice = ["gate"];
    const gate = start.cardInstances.gate!;
    gate.rezzed = false;
    gate.faceup = false;
    if (!strained) delete gate.counters;
    for (const id of ["second", "atlas"]) {
      start.corp.servers[0]!.ice.push(id);
      start.cardInstances[id]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: start.corp.servers[0]!.id,
      };
    }
    let { state: s, event } = addSparePartRunEvent(
      toRunnerTurnFromCorpMain(start),
    );
    s.cardInstances[event]!.definitionId = 1256;
    for (const [id, definitionId, faceup] of [
      ["chip", 1255, true],
      ["hidden", 1255, false],
      ["resource", 1257, true],
    ] as const) {
      s.runner.heap.push(id);
      s.cardInstances[id] = {
        ...s.cardInstances[event]!,
        instanceId: id,
        definitionId,
        faceup,
        zone: { side: "runner", zone: "heap" },
      };
    }
    expect(
      getLegalActions(s, "runner")
        .filter((a) => a.source === event && a.type === "play_event")
        .map((a) => a.payload?.serverId),
    ).toEqual(["r1"]);
    s = playSparePartRun(s, event, "r1");
    for (
      let i = 0;
      i < 16 && s.run && !s.pendingChoice && s.run.phase !== "access";
      i++
    )
      s = apply(s, s.activeSide, (a) =>
        ["continue_run", "decline_rez"].includes(a.type),
      );
    if (strained) {
      expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
        "chip",
        "decline",
      ]);
      expect(s.run?.breach).toBeUndefined();
      s = applyChoice(s, "runner", "chip");
      expect(s.runner.grip).toContain("chip");
    } else expect(s.runner.heap).toContain("chip");
    expect(s.run?.breach?.serverId).toBe("r1");
    const publicView = getPlayerView(s, "corp");
    expect(
      publicView.opponent.heapOrArchives?.some(
        (c) => c.instanceId === "hidden" && c.known,
      ),
    ).not.toBe(true);
    const events = publicView.publicEvents.flatMap(
      (e) => e.publicPayload.maintenanceCompletionChanges ?? [],
    );
    expect(events.map((e) => e.status)).toEqual(
      strained ? ["hardware_opened", "hardware_returned"] : [],
    );
    if (strained)
      expect(events.at(-1)).toMatchObject({
        sourceDefinitionId: 1256,
        targetDefinitionId: 1255,
        serverId: "r1",
      });
  },
);
it("binds the chip to both normal trace windows", () => {
  expect(
    traceBaseLinkCardImplementationQuotesForDefinition(1255),
  ).toMatchObject([
    {
      baseLinkValue: 2,
      creditCost: 0,
      classicLinkModifier: { creditCost: 2, linkDelta: 1 },
    },
  ]);
  expect(cardImplementationForDefinitionId(1255)?.abilities).toMatchObject([
    {
      timing: "trace_base_link_window",
      costs: [{ amount: 0 }],
      effects: [{ baseLink: 2 }],
    },
    {
      timing: "trace_post_bid_link_window",
      costs: [{ amount: 2 }],
      effects: [{ amount: 1 }],
    },
  ]);
});
