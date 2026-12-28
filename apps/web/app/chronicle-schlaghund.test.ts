import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { schlaghundHit } from "../../../packages/engine/src/test-fixtures/schlaghund-damage";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const cards = {
  199: { title: "Get Ready to Rumble", type: "resource" },
  551: { title: "Schlaghund", type: "asset" },
  234: { title: "Emergency Self-Construct", type: "program" },
};
it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows Schlaghund's roll, outstanding damage and actual source trash separately in %s",
  (locale, messages) => {
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    const context = { cardPresentationsById: cards, translate: t };
    const { opened } = schlaghundHit();
    const replace = opened.pendingChoice!.options.find((o) => o.id !== "pass")!;
    const after = applyChoice(opened, "runner", replace.id);
    const lethal = applyChoice(opened, "runner", "pass");
    const direct = schlaghundHit({ grip: 10, replacement: false }).opened;
    const missed = schlaghundHit({ tags: 0 }).opened;
    const reaction = schlaghundHit({
      grip: 10,
      replacement: false,
      response: true,
    }).opened;
    for (const side of ["corp", "runner"] as const) {
      function item(state: typeof opened) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const main = formatChronicleEvent(event, side, context);
        const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, t);
        return (
          withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome)) ? effects : [main, ...effects]
        )
          .map((i) => [i.title, i.description].join(" "))
          .join(" ");
      }
      const roll = item(opened);
      const trashed = t("details.sourceTrashed", { source: "Schlaghund" });
      expect(roll).toContain("Schlaghund");
      expect(roll).toContain(t("details.schlaghundPending"));
      expect(roll).not.toContain(trashed);
      expect(item(after)).toContain(trashed);
      const choice = reaction.pendingChoice!.options.find(
        (o) => o.id !== "pass",
      )!;
      const used = item(applyChoice(reaction, "runner", choice.id));
      expect(used).toContain(
        t("details.postMeatDamageDiscard", {
          source: cards[199].title,
          count: 2,
        }),
      );
      expect(used).toContain(trashed);
      expect(used).not.toContain(
        t("details.sourceTrashed", { source: cards[199].title }),
      );
      const passed = item(applyChoice(reaction, "runner", "pass"));
      expect(passed).not.toContain(cards[199].title);
      expect(passed).toContain(trashed);
      expect(item(lethal)).not.toContain(trashed);
      expect(item(missed)).toContain(t("details.schlaghundNoDamage"));
      expect(item(direct)).toContain(
        t("details.schlaghundDamage", { amount: 10 }),
      );
      expect(item(reaction)).toContain(
        t("details.schlaghundDamageOnly", { amount: 10 }),
      );
    }
  },
);
