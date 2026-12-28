import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { toPublicEventForSide, validateGameState } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  apply,
  sibylEncounter,
} from "../../../../tests/maintenance-window/paystop-tag/fixture";
import { getLegalActions } from "@netgrid/engine";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const presentations = { 642: { title: "Sibyl" } };

describe("ordinary Sibyl payment in the chronicle", () => {
  it.each(["pay", "decline"] as const)(
    "renders the actual %s result from both player perspectives in every locale",
    (branch) => {
      const before = sibylEncounter(5);
      const action = getLegalActions(before, "runner").find(
        (candidate) =>
          candidate.type === "continue_run" &&
          (branch === "pay"
            ? candidate.payload?.payOrEndRunSubroutinePayment === 2
            : candidate.payload?.encounterWillEndRun === true),
      )!;
      const after = apply(before, action);
      expect(validateGameState(after).ok).toBe(true);
      expect(after.runner.credits).toBe(branch === "pay" ? 3 : 5);
      expect(Boolean(after.run)).toBe(branch === "pay");
      expect(after.corp.credits).toBe(before.corp.credits);
      if (branch === "pay") expect(after.run?.runId).toBe(before.run?.runId);
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of ["runner", "corp"] as const) {
          const event = toPublicEventForSide(after.eventLog.at(-1)!, side);
          const result = event.publicPayload.resolvedEffects?.find(
            (effect) => effect.kind === "resolve_subroutine",
          );
          expect(result).toMatchObject({
            sourceDefinitionId: 642,
            side: "runner",
            subroutineIndex: 0, amount: 2,
            paidCredits: branch === "pay" ? 2 : 0,
            endedRun: branch === "decline",
          });
          const context = { translate, cardPresentationsById: presentations };
          const primary = withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
            ? []
            : [formatChronicleEvent(event, side, context)];
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, context);
          const titles = [...primary, ...effects]
            .map((item) => item.title)
            .join("\n");
          expect(titles).toContain(
            translate(
              branch === "pay"
                ? "effect.runnerPaidToPassIce"
                : "effect.runnerDidNotPayToPassIce",
              {
                subject: translate(
                  side === "runner" ? "actor.you" : "actor.runner",
                ),
                source: "Sibyl",
                amount: 2, subroutine: translate("effect.numberedSubroutineChip", { number: 1 }),
              },
            ),
          );
          expect(titles).toContain(translate("effect.numberedSubroutineChip", { number: 1 }));
          expect(titles).toContain("2");
          expect(titles).not.toMatch(/Chronicle\.|missing|undefined/);
        }
      }
    },
  );
});
