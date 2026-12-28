import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { afterEach, expect, it } from "vitest";
import { createTranslator } from "use-intl/core";
import { chooseAiAction, buildAiDecisionInput } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { createGameAfterSetup, getLegalActions, getPlayerView } from "../../../packages/engine/src/index";
import {
  ONR_V1_1_2K_CORP_DECK, ONR_V1_1_2K_RUNNER_DECK,
  apply, putCorpRootInRemote, scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatChronicleEvent, formatChronicleEffectItems, type ChronicleTranslate } from "../../../apps/web/app/chronicle";
import de from "../../../apps/web/messages/de.json";
import en from "../../../apps/web/messages/en.json";
import fr from "../../../apps/web/messages/fr.json";

afterEach(resetResidentPlanPortfolioMemory);
it("scores through the native Score plan and presents the actual payout to both sides", () => {
  let state = createGameAfterSetup({
    seed: "contract-native",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter((card) => ![407, 688].includes(card.id)),
        { id: 688, quantity: 1 }, { id: 407, quantity: 1 },
      ],
    },
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  scoreCorpAgendaForTest(state, 407);
  const card = putCorpRootInRemote(state, 688);
  state.cardInstances[card]!.advancementCounters = 3;
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances).filter((c) => c.owner === "corp"))
    counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "contract-native", side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({cardId, quantity})),
    },
  });
  const decision = chooseAiAction(input);
  const action = getLegalActions(state, "corp").find((a) => a.actionId === decision.actionId)!;
  expect(decision.fallbackUsed).toBe(false);
  expect(action.type).toBe("score_agenda");
  expect(action.source).toBe(card);
  expect(decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe("corp.score_agenda");
  const credits = state.corp.credits;
  const beforePoints = getPlayerView(state, "corp").own.agendaPoints;
  // Printed rule: two credits per point after scoring this one-point agenda.
  const expectedGain = 2 * (beforePoints + 1);
  state = apply(state, "corp", (a) => a.actionId === decision.actionId);
  expect(state.corp.credits - credits).toBe(expectedGain);
  expect(state.corp.scoreArea).toContain(card);
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(beforePoints + 1);
  const messages = { de, en, fr };
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(state, side).publicEvents.at(-1)!;
    const payout = event.publicPayload.resolvedEffects?.filter(effect =>
      effect.kind === "gain_credits" && effect.sourceDefinitionId === 688,
    );
    expect(payout).toMatchObject([{ side: "corp", amount: expectedGain }]);
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" }) as unknown as ChronicleTranslate;
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: { 688: { title: "The Next Big Contract" } },
      });
      const rendered = JSON.stringify([item, ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, undefined, translate)]);
      expect(item.title).toContain("The Next Big Contract");
      expect(item.title).toMatch(new RegExp(`\\b${expectedGain}\\b`));
      expect(rendered).toMatch(new RegExp(`\\b${expectedGain}\\b`));
      expect(rendered).not.toMatch(/unbekannt|unknown|inconnu|missing/i);
    }
  }
});
