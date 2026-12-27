import { expect, it, afterEach } from "vitest";
import { mixedDeparture } from "./loan-fixture";
import { compareMove } from "./players";
import {
  applyChoices,
  applyChoice,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  hashState,
  validateGameState,
  replayEvents,
  getPlayerView,
} from "../../packages/engine/src/index";
import { chooseAiAction } from "../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { nativeInput } from "../maintenance-window/final-support/fixture";
import { choicePromptPresentationLabel } from "../../apps/web/app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../apps/web/app/action-board/choice-option";
afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "LION-28 lets the Runner order a debt and damage independently (Corp trash %s)",
  (corp) => {
    const { s, ids, side, opening } = mixedDeparture(corp);
    expect(validateGameState(s).errors).toEqual([]);
    for (const order of [ids, ids.slice().reverse()]) {
      const held = applyChoices(
        opening,
        side,
        order.map(
          (id) =>
            opening.pendingChoice!.options.find((o) => o.value === id)!.id,
        ),
      );
      expect(validateGameState(held).errors).toEqual([]);
      expect(held.runner.heap.filter((id) => ids.includes(id))).toEqual(order);
      expect(held.runner.credits).toBe(7);
      expect(held.winner).toBeNull();
      expect(held.pendingChoice?.source).toBe("runner.departure_order");
      expect(getPlayerView(held, "corp").pendingChoice).toBeUndefined();
      const view = getPlayerView(held, "runner");
      const choice = view.pendingChoice!;
      for (const locale of ["de", "en", "fr"] as const) {
        expect(choicePromptPresentationLabel(choice, locale)).toMatch(
          /Abgang|leaving play|sortie de jeu/,
        );
        expect(
          choice.options.map((o) =>
            choiceOptionPresentationLabel(choice, o, locale, {
              380: { title: "Loan from Chiba" },
              1064: { title: "Mateo, Apprentice Incompetent" },
            }),
          ),
        ).toEqual(
          {
            de: ["Kredit aus Chiba", "Mateo, angehender Versager"],
            en: ["Loan from Chiba", "Mateo, Apprentice Incompetent"],
            fr: ["Prêt de Chiba", "Mateo, apprenti incapable"],
          }[locale],
        );
      }
      const lose = applyChoice(held, "runner", "payment");
      expect(lose.winner).toBe("corp");
      expect(lose.runner.credits).toBe(7);
      expect(lose.pendingRunnerSale).toBeUndefined();
      expect(lose.pendingRunnerOwnDepartureDamage).toBeUndefined();
      expect(lose.pendingRunnerDeparturePayments).toBeUndefined();
      const hit = compareMove(held, "runner", {
        type: "resolve_choice",
        optionIndex: 1,
      });
      expect(hit.runner.credits).toBe(7);
      expect(hit.pendingChoice?.source).toContain("replacement");
      const replacement = hit.pendingChoice!.options.find(
        (o) => o.id !== "pass",
      )!;
      const saved = applyChoice(hit, "runner", replacement.id);
      expect(saved.winner).toBeNull();
      expect(saved.runner.credits).toBe(corp ? 7 : 13);
      expect(saved.pendingRunnerDeparturePayments).toBeUndefined();
      expect(saved.pendingRunnerSale).toBeUndefined();
      expect(
        saved.eventLog
          .at(-1)!
          .publicPayload.resolvedEffects?.filter(
            (e) => e.kind === "pay_credits_or_lose_game",
          ),
      ).toMatchObject([{ paidCredits: 10, sourceDefinitionId: 380 }]);
      for (const end of [lose, saved]) {
        expect(validateGameState(end).errors).toEqual([]);
        expect(
          replayEvents(s, end.eventLog.slice(s.eventLog.length))
            .actualFinalStateHash,
        ).toBe(hashState(end));
      }
    }
  },
);
it.each([7, 10])(
  "LION-28 resolves a mandatory departure order from the visible %i pool",
  (pool) => {
    const { opening, ids, side } = mixedDeparture(false, pool);
    const held = applyChoices(
      opening,
      side,
      ids.map(
        (id) => opening.pendingChoice!.options.find((o) => o.value === id)!.id,
      ),
    );
    if (pool === 10) {
      const paid = applyChoice(held, "runner", "payment");
      expect(paid.runner.credits).toBe(0);
      expect(paid.pendingRunnerDeparturePayments).toBeUndefined();
      const saved = applyChoice(
        paid,
        "runner",
        paid.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
      );
      expect(saved.runner.credits).toBe(16);
      expect(saved.winner).toBeNull();
      expect(validateGameState(saved).errors).toEqual([]);
    }
    const decision = chooseAiAction(nativeInput(held, "runner"));
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      pool === 7 ? "damage" : "payment",
    ]);
  },
);
