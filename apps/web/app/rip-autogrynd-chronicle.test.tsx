import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { autogryndBreakFixture } from "../../../tests/cards/autogrynd/fixture";
import {
  apply,
  applyChoice,
  cardCounterAmount,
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
      expect(broken.runner.credits).toBe(f.encounter.runner.credits - 1);
      expect(cardCounterAmount(broken, f.stealth[0]!, "bit")).toBe(
        copies === 1 ? 1 : 2,
      );
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(broken, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById,
        });
        expect(item.title).toContain(cardPresentationsById[1179]!.title);
        expect(item.description).toContain(copies === 1 ? lost : pending);
        expect(item.description).toContain(
          translate(
            copies === 1
              ? "event.postBreakStealthLost"
              : "event.postBreakStealthPending",
            { amount: 1 },
          ),
        );
      }
      if (copies === 2) {
        expect(getPlayerView(broken, "corp").pendingChoice).toBeUndefined();
        const target = broken.pendingChoice!.options.find(
          (option) => option.value === f.stealth[1],
        )!;
        const done = applyChoice(broken, "runner", target.id);
        expect(cardCounterAmount(done, f.stealth[0]!, "bit")).toBe(2);
        expect(cardCounterAmount(done, f.stealth[1]!, "bit")).toBe(1);
        for (const side of ["runner", "corp"] as const) {
          const event = getPlayerView(done, side).publicEvents.at(-1)!;
          const item = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById,
          });
          expect(item.title).toContain(cardPresentationsById[1179]!.title);
          expect(item.title).toContain(choice);
          expect(event.publicPayload.postBreakStealthLoss).toBe(1);
          expect(item.title).toMatch(/\b1\b/);
          const chosenDefinition =
            done.cardInstances[f.stealth[1]!]!.definitionId;
          expect(item.title).not.toContain(
            cardPresentationsById[chosenDefinition]!.title,
          );
          expect(item.description ?? "").not.toContain(
            cardPresentationsById[chosenDefinition]!.title,
          );
          expect(JSON.stringify(item)).not.toContain(target.id);
        }
      }
    }
  },
);
