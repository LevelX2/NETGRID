import { testCardTitle } from "../../../tests/fixtures/card-title";
import { it, expect } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { corpBoard } from "../../../tests/maintenance-window/extension-fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { createTranslator } from "use-intl/core";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { localizedActionButtonLabel } from "./action-board/localized-label";
const cards = {
  699: { title: "Atlas" },
  1252: { title: "Maintenance Reserve" },
  1254: { title: "Emergency Mode" },
};
it.each(["de", "en", "fr"] as const)(
  "shows reserve payment, draw, pass and fort-local wear removal in %s",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: { en, de, fr }[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const state = corpBoard();
    const action = getPlayerView(state, "corp").legalActions.find(
      (a) => a.type === "repair_card",
    )!;
    expect(localizedActionButtonLabel(action, locale, cards)).toContain(
      "Maintenance Reserve",
    );
    const paid = apply(state, "corp", (a) => a.type === "repair_card");
    const draw = applyChoice(paid, "corp", "draw");
    const pass = applyChoice(paid, "corp", "decline");
    const repair = applyChoice(draw, "corp", "gate");
    const skip = applyChoice(draw, "corp", "decline");
    const view = getPlayerView(draw, "corp");
    for (const v of [view, buildMatchPlayerOffer(view)]) {
      const choice = v.pendingChoice!;
      const label = choiceOptionPresentationLabel(
        choice,
        choice.options[0]!,
        locale,
        cards,
        v,
      );
      expect(label).toContain("ICE 2");
      expect(label).toContain(
        testCardTitle(1254, locale),
      );
    }
    for (const side of ["corp", "runner"] as const)
      for (const s of [paid, draw, pass, repair, skip]) {
        const event = getPlayerView(s, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        expect(item.title).toContain(
          s === paid || s === draw || s === pass
            ? "Maintenance Reserve"
            : "Emergency Mode",
        );
        if (s === repair) expect(item.title).toContain("2");
      }
  },
);
