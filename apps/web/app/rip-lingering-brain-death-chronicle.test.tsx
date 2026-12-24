import { accessibleCreditText, markupText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  brainDeath,
  lingeringAccess,
} from "../../../tests/cards/lingering-brain-death/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "jedes Paket kostet 4", "8 Credits", "2 Hirnschaden"],
  ["en", en, "each damage increment costs 4", "8 credits", "2 core damage"],
  ["fr", fr, "chaque dégât coûte 4", "8 crédits", "2 dégâts cérébraux"],
] as const)(
  "shows the unit price, selected total and damage in %s",
  (locale, messages, unit, total, damage) => {
    const f = lingeringAccess({ credits: 8 });
    const choice = getPlayerView(f.access, "corp").pendingChoice!;
    const option = choice.options.find((o) => o.id === "pay_2")!;
    expect(
      choiceOptionPresentationLabel(choice, option, locale).toLowerCase(),
    ).toContain(total.toLowerCase());
    const numbered = buildMatchPlayerOffer(
      getPlayerView(f.access, "corp"),
    ).pendingChoice!;
    const numberedOption = numbered.options.find(
      (o) => o.metadata?.creditCost === 8,
    )!;
    expect(typeof numberedOption.id).toBe("number");
    expect(
      choiceOptionPresentationLabel(
        numbered,
        numberedOption,
        locale,
      ).toLowerCase(),
    ).toContain(total.toLowerCase());
    const paid = applyChoice(f.access, "corp", option.id);
    expect(paid.corp.credits).toBe(f.access.corp.credits - 8);
    expect(paid.runner.coreDamage).toBe(f.access.runner.coreDamage + 2);
    const declined = applyChoice(f.access, "corp", "decline");
    expect(declined.corp.credits).toBe(f.access.corp.credits);
    expect(declined.runner.coreDamage).toBe(f.access.runner.coreDamage);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (s: typeof paid) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-1)}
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
      const opened = render(f.access);
      expect(opened).toContain(cards[brainDeath]!.title);
      expect(markupText(opened)).toContain(unit);
      const resolved = render(paid);
      expect(resolved).toContain(cards[brainDeath]!.title);
      expect(accessibleCreditText(resolved).toLowerCase()).toContain(total.toLowerCase());
      expect(markupText(resolved)).toContain(damage);
    }
  },
);
