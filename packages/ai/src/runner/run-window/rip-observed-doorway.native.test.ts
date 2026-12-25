import {
  simonGravesSetup,
  startRdAccess,
} from "../../../../../tests/cards/rip-access/fixture";
import { ripRezFixture } from "../../../../../tests/cards/rip-rez/fixture";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { expect, it } from "vitest";
import { applyAction, getPlayerView } from "@netgrid/engine";
import { observedDoorwayFixture } from "../../../../../tests/cards/observed-doorway/fixture";
import { isVisibleHardEndRunSubroutine } from "../../run-analysis/visible-subroutine-semantics";
import { sanitizeVisibleEffectiveIceRunQuote } from "../../actions/visible-effective-ice-run-quote";

it.each(
  [1131, 1132, 1135, 1137, 1129].flatMap((id) =>
    [false, true].map((marked) => [marked, id] as const),
  ),
)(
  "consumes the exact public run-ending marker quote (%s, %i), for both sides",
  (marked, id) => {
    const f = observedDoorwayFixture(marked, id);
    for (const side of ["runner", "corp"] as const) {
      const expectedIce = side === "corp" ? f.ice : publicInstallationOf(f.encounter, f.ice);
      const ice = getPlayerView(f.encounter, side)
        .servers.find((s) => s.id === "rd")
        ?.ice.find((c) => c.instanceId === expectedIce);
      expect(ice?.definitionId).toBe(id);
      const raw = ice?.effectiveRunQuote;
      expect(raw).toBeDefined();
      const quote = sanitizeVisibleEffectiveIceRunQuote(raw);
      expect(quote?.subroutines[0]).toMatchObject({
        type: "end_the_run_if_runner_icebreaker_counter",
        runnerIcebreakerCounterConditionMet: marked,
      });
      expect(isVisibleHardEndRunSubroutine(quote!.subroutines[0]!)).toBe(
        marked,
      );
    }
  },
);

it("offers the public paid mark removal to the existing recovery owner", () => {
  const f = observedDoorwayFixture(true);
  const position = f.before;
  position.cardInstances[f.ice]!.faceup = true;
  position.cardInstances[f.ice]!.rezzed = true;
  position.runner.clicks = 1;
  position.runner.credits = 1;
  const decision = buildAiDecisionInput(position, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "rip-observed-doorway-recovery",
      side: "runner",
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 226, quantity: 1 },
      ].map((row) => ({ cardId: row.id, quantity: row.quantity })),
    },
  });
  const result = chooseAiAction(decision);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = decision.legalActions.find(
    (a) => a.actionId === result.actionId,
  );
  expect(action?.payload?.runnerAbility).toBe("remove_icebreaker_rip_counter");
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  const next = apply(position, "runner", (a) => a.actionId === result.actionId);
  expect(cardCounterAmount(next, f.breaker, "rip")).toBe(0);
});

it.each(
  [
    { id: 1116, breaker: 226 },
    { id: 1134, breaker: 248 },
    { id: 1118, breaker: 1180 },
  ].flatMap((card) => [0, 1, 3].map((first) => ({ ...card, first }))),
)(
  "reads ICE $id strength directly from the public Engine quote ($first)",
  ({ id, breaker, first }) => {
    const f = observedDoorwayFixture(false, id, breaker, { first });
    const nativePosition = f.before.corp.servers.find((server) => server.id === "rd")!.ice.indexOf(f.ice);
    expect(nativePosition).toBeGreaterThanOrEqual(0);
    const before = getPlayerView(f.before, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice[nativePosition];
    expect(before?.known).toBe(false);
    expect(before?.effectiveRunQuote).toBeUndefined();
    const after = getPlayerView(f.encounter, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((ice) => ice.instanceId === publicInstallationOf(f.encounter, f.ice));
    expect(after?.definitionId).toBe(id);
    const quote = sanitizeVisibleEffectiveIceRunQuote(after?.effectiveRunQuote);
    expect(quote?.encounterStrength).toBe(first);
    expect(isVisibleHardEndRunSubroutine(quote!.subroutines[0]!)).toBe(true);
  },
);

it.each([
  { id: 1114, breaker: 248 },
  { id: 1120, breaker: 1180 },
])(
  "reads separate native damage and hard-stop facts from ICE $id",
  ({ id, breaker }) => {
    const f = observedDoorwayFixture(false, id, breaker, { first: 2 });
    const ice = getPlayerView(f.encounter, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === publicInstallationOf(f.encounter, f.ice));
    expect(ice?.definitionId).toBe(id);
    const quote = sanitizeVisibleEffectiveIceRunQuote(ice?.effectiveRunQuote)!;
    expect(quote.encounterStrength).toBe(2);
    expect(quote.subroutines[0]).toMatchObject({
      type: "do_damage",
      damageType: "net",
      amount: 1,
      preventable: true,
    });
    expect(isVisibleHardEndRunSubroutine(quote.subroutines[0]!)).toBe(false);
    expect(isVisibleHardEndRunSubroutine(quote.subroutines[1]!)).toBe(true);
  },
);

it("quotes both threats at Sparticus's third break index", () => {
  const f = observedDoorwayFixture(false, 1141, 1180, { first: 2 });
  const ice = getPlayerView(f.encounter, "runner")
    .servers.find((server) => server.id === "rd")
    ?.ice.find((card) => card.instanceId === publicInstallationOf(f.encounter, f.ice));
  expect(ice?.definitionId).toBe(1141);
  const quote = sanitizeVisibleEffectiveIceRunQuote(ice?.effectiveRunQuote)!;
  expect(quote.encounterStrength).toBe(2);
  expect(quote.subroutines.map(isVisibleHardEndRunSubroutine)).toEqual([
    false,
    false,
    true,
  ]);
  expect(quote.subroutines[2]).toMatchObject({
    damageType: "core",
    amount: 1,
    endRunAfterDamage: true,
  });
});

it("offers the corp planner the actual zero-credit rez after scored and local discounts", () => {
  const { approach, ice } = ripRezFixture({ scored: true, region: true });
  const input = buildAiDecisionInput(approach, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "rip-technology-corp",
      side: "corp",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1109, 1173, 1116].map((id) => ({ id, quantity: 1 })),
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const offered = input.legalActions.find(
    (a) => a.type === "rez_ice" && a.source === ice,
  );
  expect(offered?.costs).toEqual([{ credits: 0 }]);
});

it("the Corp ambush owner binds RIP Database's mandatory public ICEbreaker choice", () => {
  const { state, breaker, second } = simonGravesSetup(true, 1169);
  if (!second) throw Error("missing second RIP Database target");
  const access = startRdAccess(state, "r1");
  const input = buildAiDecisionInput(access, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "rip-database-corp",
      side: "corp",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1169, 1116, 1133].map((id) => ({ id, quantity: 1 })),
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.ambush_and_bluff",
  );
  const selection = result.selectedChoices;
  expect(selection?.choiceId).toBe(access.pendingChoice!.choiceId);
  expect(selection?.selectedOptionIds).toHaveLength(1);
  const option = input.playerView.pendingChoice?.options.find((o) =>
    Array.isArray(selection?.selectedOptionIds) && selection.selectedOptionIds[0] === o.id,
  );
  const targets = [breaker, second].filter(
    (id) => publicInstallationOf(access, id) === option?.value,
  );
  expect(targets).toHaveLength(1);
  const target = targets[0]!;
  expect(access.pendingChoice?.options.some((o) => o.value === target)).toBe(true);
  expect(option).toBeDefined();
  if (
    !result.actionId ||
    !result.selectedChoices ||
    typeof option?.value !== "string"
  )
    throw Error("missing RIP Database choice binding");
  const applied = applyAction(access, {
    matchId: access.matchId,
    side: "corp",
    actionId: result.actionId,
    clientKnownStateVersion: access.stateVersion,
    idempotencyKey: "rip-database-native-choice",
    selectedChoices: result.selectedChoices,
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw Error(applied.error.message);
  expect(cardCounterAmount(applied.state, target, "rip")).toBe(1);
  expect(cardCounterAmount(applied.state, target === breaker ? second : breaker, "rip")).toBe(0);
});

it("Beagle exposes the Engine's numeric trace limit and tag receipt to native AI", () => {
  const f = observedDoorwayFixture(false, 1115, 1180, {
    first: 2,
    second: { definitionId: 248, counters: 1 },
  });
  const ice = getPlayerView(f.encounter, "runner")
    .servers.find((s) => s.id === "rd")
    ?.ice.find((c) => c.instanceId === publicInstallationOf(f.encounter, f.ice));
  expect(ice?.definitionId).toBe(1115);
  const quote = ice?.effectiveRunQuote;
  expect(
    sanitizeVisibleEffectiveIceRunQuote(quote)?.subroutines[0],
  ).toMatchObject({
    traceLimit: 3,
    traceSuccessEffect: { type: "add_tag", amount: 1 },
  });
});

it("Concentric Walls quotes independently identified hard stops to the native AI", () => {
  const f = observedDoorwayFixture(false, 1117, 248, {
    first: 2,
    second: { definitionId: 226, counters: 1 },
  });
  const ice = getPlayerView(f.encounter, "runner")
    .servers.find((s) => s.id === "rd")
    ?.ice.find((c) => c.instanceId === publicInstallationOf(f.encounter, f.ice));
  expect(ice?.definitionId).toBe(1117);
  const quote = ice?.effectiveRunQuote;
  const routines =
    sanitizeVisibleEffectiveIceRunQuote(quote)?.subroutines ?? [];
  expect(routines.map((r) => r.id)).toEqual(["0", "1", "2", "3"]);
  expect(routines.map(isVisibleHardEndRunSubroutine)).toEqual([
    true,
    true,
    true,
    true,
  ]);
});

it.each([0, 3, 7])(
  "passes Wall of Electrons' Engine-bound W6 threat (%i RIP) to native AI",
  (total) => {
    const f = observedDoorwayFixture(false, 1144, 248, { first: total });
    const ice = getPlayerView(f.encounter, "runner")
      .servers.find((s) => s.id === "rd")
      ?.ice.find((c) => c.instanceId === publicInstallationOf(f.encounter, f.ice));
    expect(ice?.definitionId).toBe(1144);
    const quote = ice?.effectiveRunQuote;
    const routine = sanitizeVisibleEffectiveIceRunQuote(quote)?.subroutines[0]!;
    expect(routine.randomEndRunSuccesses).toBe(
      Math.max(0, Math.min(6, total - 1)),
    );
    expect(isVisibleHardEndRunSubroutine(routine)).toBe(total === 7);
  },
);
