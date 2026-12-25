import { definitionFor } from "../../../../engine/src/game/state/card-server-lookup";
import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import type { GameState, CorpIceReserveQuote } from "@netgrid/shared";
import { assessCorpBoardProtectionDelta } from "./board-protection-delta";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  scoredIceReserveFixture,
  scoreReserve,
  nextReserveTurn,
} from "../../../../engine/src/test-fixtures/scored-ice-reserve-fixture";
import {
  apply,
  applyChoices,
  moveCorpCardToHq,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { reservedIceIds } from "../../../../engine/src/game/install/corp-ice-reserve";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { boundCurrentStepProjection } from "../../plans/turn-projection";
afterEach(resetResidentPlanPortfolioMemory);

function choose(
  state: GameState,
  expectedModule: string | null = "corp.defend_servers",
) {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === "corp")
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "scored-ice-reserve",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject(
    expectedModule
      ? {
          selectedPlan: { moduleId: expectedModule },
          route: {
            actionId: action.actionId,
            stateVersion: state.stateVersion,
          },
        }
      : {
          engineWindowAction: { actionId: action.actionId },
          executionOrigin: { stateVersion: state.stateVersion },
        },
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  const selected = decision.selectedChoices?.selectedOptionIds;
  if (
    !Array.isArray(selected) ||
    !selected.every((id) => typeof id === "string")
  )
    throw Error("reserve_decision_option_ids_missing");
  return {
    state: result.state,
    decision,
    input,
    action,
    selectedOptionIds: selected as string[],
  };
}
it.each([true, false])(
  "reclaims Archives ICE and takes HQ ICE only when immediate HQ coverage survives (extra HQ ICE: %s)",
  (extraHqIce) => {
    const f = scoredIceReserveFixture(491);
    const [archives, hq, spare] = f.targets as [string, string, string];
    // Author only the fixture's starting zones. Score and selection both
    // use actual native actions, with identical ICE names in both zones.
    for (const id of [...f.state.corp.hq]) {
      const c = f.state.cardInstances[id]!;
      if (definitionFor(f.state, id).type !== "ice") continue;
      removeFromAllZones(f.state, id);
      f.state.corp.rd.push(id);
      Object.assign(c, { zone: { side: "corp", zone: "rd" }, faceup: false });
    }
    for (const id of [hq, spare]) {
      removeFromAllZones(f.state, id);
      const zone = id === hq || extraHqIce ? "hq" : "rd";
      f.state.corp[zone].push(id);
      Object.assign(f.state.cardInstances[id]!, {
        zone: { side: "corp", zone },
        faceup: false,
      });
    }
    const before = structuredClone(f.state);
    const scored = scoreReserve(f.state, f.source);
    expect(scored.corp.clicks).toBeGreaterThan(0);
    expect(scored.pendingChoice?.options).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: archives,
          metadata: expect.objectContaining({
            iceReserveSourceZone: "archives",
          }),
        }),
        expect.objectContaining({
          id: hq,
          metadata: expect.objectContaining({ iceReserveSourceZone: "hq" }),
        }),
      ]),
    );
    const stored = choose(scored);
    expect(stored.selectedOptionIds[0]).toBe(archives);
    expect(stored.selectedOptionIds).toHaveLength(extraHqIce ? 2 : 1);
    expect(reservedIceIds(stored.state, f.source)).toEqual(
      stored.selectedOptionIds,
    );
    expect(stored.state.corp.hq.some((id) => id === hq || id === spare)).toBe(
      true,
    );
    expect(stored.state.corp.credits).toBe(scored.corp.credits);
    expect(
      replayEvents(before, stored.state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(stored.state),
    });
  },
);
it.each([true, false])(
  "assesses a spare outside unchanged inactive layers and rechecks the later budget, initially funded %s",
  (funded) => {
    const f = scoredIceReserveFixture(635);
    for (const server of ["hq", "rd", "archives"]) {
      const id = moveCorpCardToHq(f.state, 491);
      f.state = apply(
        f.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === server,
      );
    }
    const scored = scoreReserve(f.state, f.source);
    scored.corp.credits = funded ? printedRez(635) * 2 : 0;
    const stored = choose(scored);
    expect(stored.selectedOptionIds).toHaveLength(funded ? 2 : 0);
    expect(stored.state.corp.credits).toBe(scored.corp.credits);
    if (!funded) return;
    const turn = nextReserveTurn(stored.state);
    turn.corp.credits = 0;
    const later = choose(turn);
    expect(later.selectedOptionIds).toEqual(["decline"]);
    expect(reservedIceIds(later.state, f.source)).toHaveLength(2);
    expect(
      replayEvents(turn, later.state.eventLog.slice(turn.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(later.state) });
  },
);
it.each([0, 3])(
  "binds preparation and next-turn installation with %i existing ICE to native Defense and replay",
  (count) => {
    const f = scoredIceReserveFixture(491, Array<number>(count * 3).fill(89));
    for (const server of ["hq", "rd", "archives"]) {
      for (let i = 0; i < count; i++) {
        const c = Object.values(f.state.cardInstances).find(
          (c) =>
            c.definitionId === 89 &&
            !f.targets.includes(c.instanceId) &&
            c.zone.zone !== "serverIce",
        )!;
        removeFromAllZones(f.state, c.instanceId);
        f.state.corp.hq.push(c.instanceId);
        c.zone = { side: "corp", zone: "hq" };
        f.state = apply(
          f.state,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === c.instanceId &&
            a.payload?.serverId === server,
        );
        // Authored initial board: three active Minotaurs currently have no outer wall.
        Object.assign(f.state.cardInstances[c.instanceId]!, {
          faceup: true,
          rezzed: true,
        });
      }
    }
    const before = structuredClone(f.state);
    const scored = scoreReserve(f.state, f.source);
    expect(AI_HINTS_BY_CARD.get(1243)?.iceReserve).toMatchObject({
      capacity: 2,
      prepareActions: 0,
      availability: "corp_score_area",
      preparation: "on_score",
      installWindow: "start_of_owner_turn",
      installDiscount: 2,
    });
    const stored = choose(scored);
    const preparationQuote: CorpIceReserveQuote = JSON.parse(
      String(stored.action.payload?.corpIceReserveQuoteJson),
    );
    const evidence = preparationQuote.targets.map((t) =>
      t.complete
        ? {
            server: t.serverId,
            current: t.currentCredits,
            conditional: t.conditionalCredits,
            benefit: assessCorpBoardProtectionDelta(
              stored.input,
              t.before,
              t.after,
              t.serverId,
            ),
          }
        : { server: t.serverId, reason: t.reason },
    );
    expect(
      stored.decision.selectedChoices?.selectedOptionIds,
      JSON.stringify(evidence),
    ).toHaveLength(2);
    expect(reservedIceIds(stored.state, f.source)).toHaveLength(2);
    expect(stored.state.corp.credits).toBe(scored.corp.credits);
    const turn = nextReserveTurn(stored.state),
      chosen = choose(turn);
    expect(chosen.decision.selectedChoices?.selectedOptionIds).not.toEqual([
      "decline",
    ]);
    expect(reservedIceIds(chosen.state, f.source)).toHaveLength(1);
    const installed = f.targets.find(
      (id) => chosen.state.cardInstances[id]!.zone.zone === "serverIce",
    )!;
    expect(chosen.state.cardInstances[installed]!.rezzed).toBe(false);
    const option = turn.pendingChoice!.options.find(
      (o) => o.id === chosen.selectedOptionIds[0],
    )!;
    expect(installed).toBe(option.value);
    expect(chosen.state.corp.servers.find(
      (server) => server.id === option.metadata!.targetServerId,
    )!.ice.at(-1)).toBe(installed);
    expect(chosen.state.corp.credits).toBe(turn.corp.credits - option.metadata!.creditCost!);
    const candidate = buildActionSemanticCandidates({
      legalActions: chosen.input.legalActions,
      observerSide: "corp",
      stateVersion: turn.stateVersion,
    })[0]!;
    expect(option.metadata!.creditCost).toBe(Math.max(0, count - 2));
    expect(
      boundCurrentStepProjection(chosen.input, candidate)?.liquidCreditCost,
    ).toBe(option.metadata!.creditCost);
    const replay = replayEvents(
      before,
      chosen.state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(chosen.state));
  },
);
it("resolves the native ordering choice for two independent scored reserves", () => {
  const f = scoredIceReserveFixture();
  let state = applyChoices(scoreReserve(f.state, f.source), "corp", [
    f.targets[0]!,
  ]);
  const second = moveCorpCardToHq(state, 1243);
  state = applyChoices(scoreReserve(state, second), "corp", [f.targets[1]!]);
  state = nextReserveTurn(state);
  expect(state.pendingChoice?.source).toMatch(/^corp_start.order:/);
  state = choose(state, null).state;
  expect(state.pendingChoice?.source).toBe("corp_start.ice_reserve");
  state = choose(state).state;
  expect(state.pendingChoice?.source).toBe("corp_start.ice_reserve");
  state = choose(state).state;
  expect(state.pendingChoice).toBeUndefined();
});
it("natively preserves an affordable spare whose current outer installation creates no protection", () => {
  const f = scoredIceReserveFixture(89);
  // Controlled score continuation stores Minotaur; Defense must assess its actual later outer placement.
  const stored = applyChoices(scoreReserve(f.state, f.source), "corp", [
    f.targets[0]!,
  ]);
  const turn = nextReserveTurn(stored);
  const action = getLegalActions(turn, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const quote = JSON.parse(String(action.payload?.corpIceReserveQuoteJson));
  expect(
    quote.targets.some(
      (t: { complete: boolean; rezCredits: number }) =>
        t.complete && t.rezCredits < turn.corp.credits,
    ),
  ).toBe(true);
  const chosen = choose(turn);
  expect(chosen.decision.selectedChoices?.selectedOptionIds).toEqual([
    "decline",
  ]);
  expect(chosen.state.corp.credits).toBe(turn.corp.credits);
  expect(reservedIceIds(chosen.state, f.source)).toEqual([f.targets[0]]);
});

it("confirms the empty private scoring choice without a fallback decision", () => {
  const f = scoredIceReserveFixture();
  for (const zone of ["hq", "archives"] as const) {
    for (const id of [...f.state.corp[zone]]) {
      if (definitionFor(f.state, id).type !== "ice") continue;
      removeFromAllZones(f.state, id);
      f.state.corp.rd.push(id);
      Object.assign(f.state.cardInstances[id]!, {
        zone: { side: "corp", zone: "rd" },
        faceup: false,
      });
    }
  }
  const scored = scoreReserve(f.state, f.source);
  expect(scored.pendingChoice).toMatchObject({
    source: "corp.ice_reserve_score",
    minSelections: 0,
    maxSelections: 0,
    options: [],
  });
  const result = choose(scored);
  expect(result.selectedOptionIds).toEqual([]);
  expect(result.state.pendingChoice).toBeUndefined();
  expect(reservedIceIds(result.state, f.source)).toEqual([]);
});
