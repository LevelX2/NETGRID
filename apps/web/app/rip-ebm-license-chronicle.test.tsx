import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  corpTrashEbm,
  ebmCorpTurn,
  prepareEbm,
} from "../../../tests/cards/negotiated-exchange/ebm-license-fixture";
import {
  bufferCore,
  chooseRecallTarget,
  playSelectiveRecall,
} from "../../../tests/cards/negotiated-exchange/stack-recall-fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "auf die Hand", "kostenlos installieren", "kostenlos installiert"],
  ["en", en, "to the grip", "for free", "installed for free"],
  ["fr", fr, "dans la main", "gratuitement", "installé gratuitement"],
] as const)(
  "shows the returned hardware and free install publicly but the offer options privately in %s",
  (locale, messages, returned, offered, installed) => {
    const f = prepareEbm();
    const corp = ebmCorpTurn(f.runner, [f.oldDeck, f.chip]);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    const mass = chooseRecallTarget(
      playSelectiveRecall(corp, f.recall),
      bufferCore,
    );
    const offer = corpTrashEbm(corp, f.source);
    const runner = getPlayerView(offer, "runner");
    const choice = runner.pendingChoice!;
    const option = choice.options.find(
      ({ id }) => id === `install:${f.oldDeck}`,
    )!;
    expect(
      choiceOptionPresentationLabel(choice, option, locale, cards, runner),
    ).toContain("2100");
    expect(getPlayerView(offer, "corp").pendingChoice).toBeUndefined();
    const installation = applyChoice(offer, "runner", option.id);

    function show(events: typeof runner.publicEvents, side: "corp" | "runner") {
      return renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
    }
    for (const side of ["corp", "runner"] as const) {
      expect(show(getPlayerView(mass, side).publicEvents, side)).toContain(
        returned,
      );
      const before = show(getPlayerView(offer, side).publicEvents, side);
      expect(before).toContain(offered);
      expect(before).not.toContain("2100");
      const after = show(getPlayerView(installation, side).publicEvents, side);
      expect(after).toContain(installed);
      expect(after).toContain("2100");
    }
  },
);
