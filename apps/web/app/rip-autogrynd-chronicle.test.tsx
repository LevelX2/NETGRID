import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { autogryndBreakFixture } from "../../../tests/cards/autogrynd/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each([
  [
    "de",
    "Tarnungsquelle",
    "Tarnungscredits verloren",
    "verursacht einen Verlust",
  ],
  ["en", "Choose the source", "Stealth credits lost", "causes a loss"],
  ["fr", "Choisir la source", "Crédits furtifs perdus", "fait perdre"],
] as const)(
  "shows the paid break's immediate or chosen Stealth loss in %s without revealing the chosen source",
  (locale, pending, lost, choice) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError(e) {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const cardPresentationsById = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const copies of [1, 2]) {
      const f = autogryndBreakFixture(copies);
      const broken = apply(
        f.encounter,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      );
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(broken, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById,
        });
        expect(item.title).toContain(cardPresentationsById[1179]!.title);
        expect(item.description).toContain(copies === 1 ? lost : pending);
      }
      if (copies === 2) {
        const target = broken.pendingChoice!.options[0]!;
        const done = applyChoice(broken, "runner", target.id);
        for (const side of ["runner", "corp"] as const) {
          const event = getPlayerView(done, side).publicEvents.at(-1)!;
          const item = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById,
          });
          expect(item.title).toContain(cardPresentationsById[1179]!.title);
          expect(item.title).toContain(choice);
          expect(JSON.stringify(item)).not.toContain(target.id);
        }
      }
    }
  },
);
