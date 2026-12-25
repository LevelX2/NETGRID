import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each(["hq", "rd"] as const)(
  "uses the native same-fort rez quote in the Defense route (grid on %s)",
  (gridFort) => {
    const corpDeck = {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 1173, quantity: 1 },
        { id: 449, quantity: 1 },
      ],
    };
    let s = createGameAfterSetup({
      seed: `rip-region-defense-${gridFort}`,
      corpDeck,
    });
    s = apply(s, "corp", (a) => a.type === "mandatory_draw");
    s.corp.credits = 1;
    const grid = moveCorpCardToHq(s, 1173);
    s = apply(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === grid &&
        a.payload?.serverId === gridFort,
    );
    const ice = moveCorpCardToHq(s, 449);
    s = apply(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === "hq",
    );
    s = toRunnerTurnFromCorpMain(s);
    s = apply(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const input = buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-region-defense",
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const quote = input.playerView.servers
      .find((s) => s.id === "hq")!
      .ice.find((c) => c.instanceId === ice)!.effectiveRezCostQuote;
    expect(quote).toMatchObject({
      complete: true,
      baseCredits: 1,
      finalCredits: gridFort === "hq" ? 0 : 1,
    });
    const rez = input.legalActions.find(
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    expect(Boolean(rez)).toBe(gridFort === "hq");
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(action.type).toBe(gridFort === "hq" ? "rez_ice" : "decline_rez");
    if (gridFort === "hq") {
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "corp.defend_servers" },
        route: { actionId: action.actionId, stateVersion: s.stateVersion },
      });
      expect(action.source).toBe(ice);
    }
    const after = apply(s, "corp", (a) => a.actionId === action.actionId);
    expect(after.corp.credits).toBe(s.corp.credits);
    expect(after.cardInstances[ice]?.rezzed).toBe(gridFort === "hq");
    const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);
