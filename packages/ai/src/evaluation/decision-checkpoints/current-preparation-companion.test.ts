import { readFileSync } from "node:fs";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  bindCurrentRunnerPreparationQuotes,
  currentRunnerMainBoardCompanion,
} from "./search-preparation-quote.test-support";

function fixture(): AiDecisionInputWithDeckCapabilities {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-494-r1-g1-d133.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ).input;
}
it("uses the actual native preparation offer and executes that same source", () => {
  const captured = fixture();
  const current = bindCurrentRunnerPreparationQuotes(captured);
  const model = currentRunnerMainBoardCompanion(captured);
  const offer = current.legalActions.find((a) => a.runnerPostPassDerezQuote)!;
  expect(offer.runnerPostPassDerezQuote).toBeDefined();
  expect(offer).toEqual(
    getLegalActions(model.state, "runner").find(
      (a) => a.type === offer.type && a.source === offer.source,
    ),
  );
  const result = applyAction(model.state, {
    matchId: model.state.matchId,
    side: "runner",
    actionId: offer.actionId,
    clientKnownStateVersion: model.state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(result.state.runner.rig.programs).toContain(offer.source);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    model.state,
    result.state.eventLog.slice(model.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
});
it("rejects a changed preparation price instead of transferring an unrelated quote", () => {
  const captured = fixture();
  const current = bindCurrentRunnerPreparationQuotes(captured);
  const source = current.legalActions.find(
    (a) => a.runnerPostPassDerezQuote,
  )!.source;
  const offer = captured.legalActions.find(
    (a) => a.type === "install_card" && a.source === source,
  )!;
  offer.costs = [{ clicks: 1 }, { credits: 999 }];
  expect(() => bindCurrentRunnerPreparationQuotes(captured)).toThrow(
    /source\/capability\/cost binding unavailable/,
  );
});
it("binds a declared source even after its incidental setup ID changes", () => {
  const captured = fixture();
  const original = bindCurrentRunnerPreparationQuotes(
    captured,
  ).legalActions.find((a) => a.runnerPostPassDerezQuote)!;
  const card = captured.playerView.own.gripOrHq.find(
    (c) => c.instanceId === original.source,
  )!;
  const old = card.instanceId;
  card.instanceId = "declared-derez-source";
  for (const a of captured.legalActions.filter((a) => a.source === old)) {
    a.source = card.instanceId;
    if (a.payload?.cardId === old) a.payload.cardId = card.instanceId;
    if (a.abilityRef) a.abilityRef.sourceCardInstanceId = card.instanceId;
  }
  const offer = bindCurrentRunnerPreparationQuotes(captured).legalActions.find(
    (a) => a.source === card.instanceId && a.runnerPostPassDerezQuote,
  )!;
  expect(offer.runnerPostPassDerezQuote).toMatchObject({
    sourceCardInstanceId: card.instanceId,
    sourceDefinitionId: card.definitionId,
  });
});
