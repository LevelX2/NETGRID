import { accessibleCreditText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  franchise,
  franchisePosition,
} from "../../../tests/cards/employee-owned-franchise/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Pflichtziehen",
    "Noch 5 Marker",
    "6 Franchisemarker",
    "6 Franchisemarker bleiben",
  ],
  [
    "en",
    en,
    "mandatory draw",
    "5 remaining",
    "6 franchise counters",
    "all 6 franchise counters",
  ],
  [
    "fr",
    fr,
    "pioche obligatoire",
    "5 restants",
    "6 marqueurs de franchise",
    "6 marqueurs conservés",
  ],
] as const)(
  "displays funded, spent and preserved counters in %s",
  (locale, messages, button, spent, funded, kept) => {
    const position = franchisePosition();
    const corp = getPlayerView(position.offered, "corp");
    const choice = corp.pendingChoice!;
    for (const choice of [
      corp.pendingChoice!,
      buildMatchPlayerOffer(corp).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(choice, locale)).toContain(button);
      const skipOption = choice.options.find((o) => o.value === "skip")!;
      expect(
        choiceOptionPresentationLabel(choice, skipOption, locale),
      ).toContain(button);
    }
    const used = applyChoice(
      position.offered,
      "corp",
      choice.options.find((o) => o.value === "skip")!.id,
    );
    const preserved = applyChoice(
      position.offered,
      "corp",
      choice.options.find((o) => o.value === "draw")!.id,
    );
    expect(
      position.scored.cardInstances[position.id]?.counters?.franchise,
    ).toBe(6);
    expect(
      position.offered.cardInstances[position.id]?.counters?.franchise,
    ).toBe(6);
    expect(used.cardInstances[position.id]?.counters?.franchise).toBe(5);
    expect(used.corp.rd).toEqual(position.offered.corp.rd);
    expect(used.corp.clicks).toBe(position.offered.corp.clicks);
    expect(preserved.cardInstances[position.id]?.counters?.franchise).toBe(6);
    const drawn = apply(preserved, "corp", (a) => a.type === "mandatory_draw");
    expect(drawn.cardInstances[position.id]?.counters?.franchise).toBe(6);
    expect(drawn.corp.rd.length).toBe(position.offered.corp.rd.length - 1);
    expect(drawn.corp.hq).toContain(position.offered.corp.rd[0]!);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof used) =>
        accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={getPlayerView(state, side).publicEvents.slice(-1)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      expect(render(position.scored)).toContain(cards[franchise]!.title);
      expect(render(position.scored)).toContain(funded);
      expect(render(used)).toContain(spent);
      expect(render(preserved)).toContain(kept);
    }
  },
);
