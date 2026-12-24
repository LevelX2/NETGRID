import { spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  bioFeedback,
  bioFeedbackFixture,
} from "../../../tests/cards/bio-feedback/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Bis zu 2 kybernetische",
    "Wähle bis zu 2 kybernetische Hardwarekarten",
    "1 von 1 gewählten Karte getrasht",
    "2 unverhinderbarer Fleischschaden",
  ],
  [
    "en",
    en,
    "Choose up to 2 cybernetic hardware cards",
    "choose up to 2 pieces of cybernetic hardware",
    "trashed 1 of 1 chosen cards",
    "2 unpreventable meat damage",
  ],
  [
    "fr",
    fr,
    "Choisir jusqu’à 2 cartes",
    "choisissez jusqu’à 2 cartes de matériel cybernétique",
    "1 carte effacée sur 1 choisie",
    "2 dégâts physiques imparables",
  ],
] as const)(
  "renders actual hardware selection and independent unpreventable damage in %s",
  (locale, messages, prompt, opened, trashed, damage) => {
    const f = bioFeedbackFixture({ seed: `bio-chronicle-${locale}` });
    const picked = apply(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.source,
    );
    const view = getPlayerView(picked, "corp");
    const choice = view.pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale)).toContain(prompt);
    expect(choice.options.some((o) => o.value === f.ordinary)).toBe(false);
    const numbered = buildMatchPlayerOffer(view).pendingChoice!;
    expect(choicePromptPresentationLabel(numbered, locale)).toContain(prompt);
    expect(numbered.options.map((o) => o.id)).toEqual([1, 2, 3]);
    expect(numbered.options.map((o) => o.card?.definitionId).sort()).toEqual(
      f.targets.map((id) => f.state.cardInstances[id]!.definitionId).sort(),
    );
    expect(
      buildMatchPlayerOffer(getPlayerView(picked, "runner")).pendingChoice,
    ).toBeUndefined();
    const after = applyChoices(picked, "corp", [`target_${f.targets[0]}`]);
    expect(after.runner.heap).toContain(f.targets[0]);
    for (const id of [...f.targets.slice(1), f.ordinary])
      expect(after.runner.rig.hardware).toContain(id);
    expect(after.runner.grip).toHaveLength(picked.runner.grip.length - 2);
    expect(after.pendingChoice).toBeUndefined();
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const trashedId = f.state.cardInstances[f.targets[0]!]!.definitionId;
    for (const side of ["runner", "corp"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-2)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const display = spacedMarkupText(html);
      expect(display).toContain(cards[bioFeedback]!.title);
      expect(display).toContain(opened);
      expect(display).toContain(trashed);
      expect(display).toContain(cards[trashedId]!.title);
      expect(display).toContain(damage);
      expect(html).not.toContain(f.state.runner.grip[0]);
    }
  },
);
