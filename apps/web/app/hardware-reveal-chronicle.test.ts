import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  apply, applyChoice, moveRunnerCardCopyToGrip, putRunnerCardOnTopOfStack,
  ONR_V1_1_2K_CORP_DECK, ONR_V1_1_2K_RUNNER_DECK, toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatChronicleEvent, formatChronicleEffectItems, type ChronicleTranslate } from "../features/chronicle/chronicle";
import { choicePromptPresentationLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const prompts = {
  de: "Wähle, ob du eine Hardwarekarte aus deiner Hand vorzeigen möchtest.",
  en: "Choose whether to reveal a hardware card from your hand.",
  fr: "Choisissez si vous souhaitez révéler un matériel de votre main.",
};
it.each(["de", "en", "fr"] as const)("presents the real %s hardware reveal choice and both public outcomes", (locale) => {
  const decks = {
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => ![633, 689].includes(card.id)), { id: 633, quantity: 1 }, { id: 689, quantity: 1 }],
    },
  };
  const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" }) as unknown as ChronicleTranslate;
  const initial = toRunnerTurn(createGameAfterSetup({ seed: "mw-r26-native-web", ...decks }));
  const event = moveRunnerCardCopyToGrip(initial, 633);
  const target = putRunnerCardOnTopOfStack(initial, 689);
  const pending = apply(initial, "runner", (a) => a.type === "play_event" && a.source === event);
  expect(choicePromptPresentationLabel(getPlayerView(pending, "runner").pendingChoice!, locale)).toBe(prompts[locale]);
  expect(getPlayerView(pending, "corp").pendingChoice).toBeUndefined();
  const source = locale === "de" ? "Unter der Ladentheke" : "Under the Counter";
  const targetTitle = locale === "de" ? "Briefkasten Null" : "Mailbox Zero";
  const cards = { 633: { title: source }, 689: { title: targetTitle } };
  const corpBefore = getPlayerView(pending, "corp");
  expect(JSON.stringify(corpBefore)).not.toContain(target);
  const pendingRow = corpBefore.publicEvents.at(-1)!;
  expect(JSON.stringify(pendingRow.publicPayload)).not.toContain(targetTitle);
  for (const [option, key] of [[target, "gripHardwareRevealShown"], ["decline", "gripHardwareRevealDeclined"]] as const) {
    const final = applyChoice(pending, "runner", option);
    for (const side of ["runner", "corp"] as const) {
      const row = getPlayerView(final, side).publicEvents.at(-1)!;
      const item = formatChronicleEvent(row, side, { translate: t, cardPresentationsById: cards });
      const lines = withChroniclePresentationForTest(row, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, t);
      const rendered = JSON.stringify({ item, lines });
      expect(rendered).toContain(t(`details.${key}`, { source, target: targetTitle }));
      if (option === "decline") expect(rendered).not.toContain(targetTitle);
      else expect(rendered).toContain(targetTitle);
    }
  }
});
