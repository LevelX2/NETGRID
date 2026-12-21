import { afterEach, expect, it, vi } from "vitest";
import * as engineCards from "@netgrid/cards/engine";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { PlayerView } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import {
  untilItSmokesFixture,
  playUntilItSmokes,
} from "../../../packages/engine/src/test-fixtures/until-it-smokes-fixture";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { choicePromptPresentationLabel } from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

afterEach(() => vi.restoreAllMocks());
it.each([1, 4])(
  "carries price %s and actual target range through native/numbered offers and both DE/EN/FR chronicles",
  (price) => {
    const original = engineCards.engineCardByDefinitionId;
    vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation(
      (id) => {
        const card = original(id);
        return id !== 679 || !card
          ? card
          : {
              ...card,
              engine: {
                ...card.engine,
                fortRunWindows: card.engine.fortRunWindows!.map((rule) =>
                  rule.kind === "expose_unrezzed_ice_at_run_start"
                    ? {
                        ...rule,
                        costs: rule.costs.map((cost) =>
                          cost.kind === "credit"
                            ? { ...cost, amount: price }
                            : cost,
                        ),
                      }
                    : rule,
                ),
              },
            };
      },
    );
    for (const count of [1, 2]) {
      const f = untilItSmokesFixture();
      if (count === 2) {
        const id = addRezzedCorpIceForTest(f.state, 465, "hq", "second");
        f.state.cardInstances[id]!.rezzed = false;
        f.state.cardInstances[id]!.faceup = false;
      }
      const state = playUntilItSmokes(f.state),
        view = getPlayerView(state, "runner"),
        choice = view.pendingChoice!,
        offered = buildMatchPlayerOffer(view).pendingChoice!;
      expect(choice.runnerRunStartExposure).toMatchObject({
        creditCost: price,
        minTargets: 1,
        maxTargets: count,
      });
      expect(offered.runnerRunStartExposure).toEqual(
        choice.runnerRunStartExposure,
      );
      expect(typeof offered.choiceId).toBe("number");
      expect(choice.prompt).toContain(`${price} Credit`);
      for (const locale of ["de", "en", "fr"] as const) {
        const messages = { de, en, fr }[locale];
        const label = choicePromptPresentationLabel(choice, locale);
        expect(label).toContain(`${price}`);
        expect(label).toContain(count === 1 ? "1" : "1–2");
        expect(
          choicePromptPresentationLabel(
            offered as unknown as NonNullable<PlayerView["pendingChoice"]>,
            locale,
          ),
        ).toBe(label);
        const translate = createTranslator({
          locale,
          messages,
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of ["runner", "corp"] as const) {
          const event = getPlayerView(state, side).publicEvents.at(-1)!;
          expect(event.publicPayload).toMatchObject({
            runStartExposeCreditCost: price,
            runStartExposeMinTargets: 1,
            runStartExposeMaxTargets: count,
          });
          expect(JSON.stringify(event.publicPayload)).not.toContain(f.ice);
          const title = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: {
              679: { title: "Exposure source" },
              692: { title: "Run event" },
            },
          }).title;
          expect(title).toContain(
            translate("details.runStartExposeOffered", {
              source: "Exposure source",
              server: locale === "fr" ? "QG" : "HQ",
              amount: price,
              count: count === 1 ? 1 : "1–2",
            }),
          );
        }
      }
    }
  },
);
it("rejects a missing structured price rather than printing a default", () => {
  const choice = getPlayerView(
    playUntilItSmokes(untilItSmokesFixture().state),
    "runner",
  ).pendingChoice!;
  delete choice.runnerRunStartExposure;
  expect(() => choicePromptPresentationLabel(choice, "de")).toThrow(
    "choice_run_start_exposure_presentation_missing",
  );
});
