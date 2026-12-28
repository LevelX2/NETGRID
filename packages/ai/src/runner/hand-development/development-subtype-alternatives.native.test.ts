import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  applyNativeAuditAction,
  nativeRunnerAuditInput,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { ice: 491, covered: "wall" },
  { ice: 478, covered: "code_gate" },
  { ice: 435, covered: "sentry" },
])(
  "assigns only the $covered install to Coverage and keeps the two other offers under Development in either order",
  ({ ice, covered }) => {
    const runnerDeck = {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [233, 266, 150, 257, 274, 228, 235, 356, 357, 595].map((id) => ({
        id,
        quantity: id === 595 ? 9 : 1,
      })),
    };
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "runner-rig",
        runnerDeck,
        corpDeck: {
          ...ORIGINALSET_DEFAULT_DECKS.corp,
          cards: [
            ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
              (c) => ![491, 478, 435].includes(c.id),
            ),
            ...[491, 478, 435].map((id) => ({ id, quantity: 1 })),
          ],
        },
      }),
    );
    const builder = RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerClicks(3)
      .withRunnerCredits(15)
      .withRezzedCorpIceOnServer("hq", ice);
    for (const id of [233, 266, 150, 257, 356])
      builder.withRunnerCardInGrip(id);
    const input = nativeRunnerAuditInput(state, runnerDeck);
    const offers = input.legalActions.filter(
      (a) => a.type === "install_card" && a.payload?.selectedSubtype,
    );
    expect(offers.map((a) => a.payload?.selectedSubtype).sort()).toEqual([
      "code_gate",
      "sentry",
      "wall",
    ]);
    expect(new Set(offers.map((a) => a.source)).size).toBe(1);
    function compare(current: typeof input) {
      const decision = chooseAiAction(current);
      const planner = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
      for (const offer of offers) {
        expect(
          planner.heads
            .filter((h) => h.actionId === offer.actionId)
            .map((h) => h.moduleId),
        ).toEqual([
          offer.payload?.selectedSubtype === covered
            ? "runner.rig_and_coverage"
            : "runner.develop_board_and_hand",
        ]);
      }
      return decision.actionId;
    }
    const selected = compare(input);
    releaseAiMatchRuntime(state.matchId);
    const reversed = structuredClone(input);
    reversed.legalActions = [...input.legalActions].reverse();
    reversed.playerView.legalActions = [
      ...input.playerView.legalActions,
    ].reverse();
    expect(compare(reversed)).toBe(selected);

    // Independent continuations from the original state, one physical installation each.
    for (const offer of offers) {
      const next = applyNativeAuditAction(state, offer);
      expect(next.cardInstances[offer.source]?.selectedSubtype).toBe(
        offer.payload?.selectedSubtype,
      );
      expect(
        next.runner.rig.programs.filter((id) => id === offer.source),
      ).toHaveLength(1);
      expect(next.runner.clicks).toBe(state.runner.clicks - 1);
      expect(next.runner.grip).not.toContain(offer.source);
    }
  },
);
