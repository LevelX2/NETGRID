import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { fixture, play, runnerDeck } from "../../../tests/maintenance-window/just-a-small-favor/fixture";
import { apply, applyChoice, moveRunnerCardCopyToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatChronicleEvent, formatChronicleEffectItems, shouldSuppressChronicleEventItem, type ChronicleTranslate } from "../features/chronicle/chronicle";
import { choicePromptPresentationLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const prompts = {
  de: "Wähle, ob du eine installierte Karte kostenlos warten möchtest.",
  en: "Choose whether to repair one installed card for free.",
  fr: "Choisissez si vous souhaitez réparer gratuitement une carte installée.",
};
it.each(["de", "en", "fr"] as const)("presents the real %s choice, repair and decline in the Chronicle for both sides", (locale) => {
  const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" }) as unknown as ChronicleTranslate;
  const f = fixture({ runnerDeck: { ...runnerDeck, cards: [...runnerDeck.cards, { id: 689, quantity: 1 }] } });
  const target = moveRunnerCardCopyToGrip(f.state, 689);
  const installed = apply(f.state, "runner", (a) => a.type === "install_card" && a.source === target);
  installed.cardInstances[target]!.maintenance = true;
  const pending = play(installed, f.sources[0]!);
  expect(choicePromptPresentationLabel(getPlayerView(pending, "runner").pendingChoice!, locale)).toBe(prompts[locale]);
  const source = locale === "de" ? "Nur eine Kleinigkeit" : "Just a Small Favor";
  const targetTitle = locale === "de" ? "Briefkasten Null" : "Mailbox Zero";
  const cards = { 718: { title: source }, 689: { title: targetTitle } };
  for (const [option, key] of [[target, "freeMaintenanceDone"], ["decline", "freeMaintenanceDeclined"]] as const) {
    const final = applyChoice(pending, "runner", option);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(final, side).publicEvents.at(-1)!;
      expect(shouldSuppressChronicleEventItem(event)).toBe(false);
      const item = formatChronicleEvent(event, side, { translate: t, cardPresentationsById: cards });
      const lines = formatChronicleEffectItems(event, side, cards, t);
      expect(JSON.stringify({ item, lines })).toContain(t(`details.${key}`, { source, target: targetTitle }));
    }
  }
});
