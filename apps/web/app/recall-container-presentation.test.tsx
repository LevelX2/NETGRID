import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CARD,
  access,
  cashOut,
  fixture,
} from "../../../tests/maintenance-window/recall-container/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { cardSpec as container } from "../../../packages/cards/src/specs/maintenance-window/mw_c67_recall-container.card-spec";
const messages = { de, en, fr };
const amount = container.engine.abilities[0]!.effects[0]!.amount;
const price = container.engine.accessEffects[0]!.cost.amount;
const creditLabel = (value: number) =>
  new RegExp(`\\b${value}\\s+(Credit|credit|crédit)`);

it.each(["de", "en", "fr"] as const)(
  "presents native and numbered choices and the actual chronicle in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const f = fixture();
    const pending = access(f.state);
    const paid = applyChoice(pending, "corp", "pay");
    const resolved = applyChoice(paid, "runner", "target_" + f.hardware[0]);
    const own = fixture({ rezzed: true, runnerTurn: false, credits: 0 });
    for (const [mode, state] of [
      ["opened", pending],
      ["paid", paid],
      ["resolved", resolved],
      ["declined", applyChoice(pending, "corp", "decline")],
      [
        "trashed",
        apply(resolved, "runner", (a) => a.type === "trash_accessed_card"),
      ],
      ["cashout", cashOut(own.state, own.source)],
      ["unaffordable", access(fixture({ credits: price - 1 }).state)],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        expect(text).toContain(presentations[CARD]!.title);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined/,
        );
        if (mode === "opened" || mode === "paid" || mode === "unaffordable")
          expect(text).toMatch(creditLabel(price));
        if (mode === "paid") {
          expect(text).toMatch(/Runner/);
          expect(text).toMatch(/1/);
          expect(text).toMatch(/wählt|chooses|choisit/);
        }
        if (mode === "resolved") {
          expect(text).toContain(presentations[668]!.title);
          expect(text).not.toMatch(
            /Entwicklungsmarker|advancement counter|marqueur d.avancement/i,
          );
        }
        if (mode === "cashout") {
          expect(text).toMatch(creditLabel(amount));
          expect(text).toMatch(/getrasht|trashed|effacé/);
        }
        if (mode === "trashed") expect(text).toMatch(/getrasht|trashed|effacé/);
        if (mode === "declined")
          expect(text).toMatch(/verzicht|declin|renonc|refusé/i);
        for (const id of [...state.corp.hq, ...state.corp.rd])
          expect(JSON.stringify(events)).not.toContain('"' + id + '"');
      }
    }
    for (const numbered of [false, true]) {
      const paymentView = getPlayerView(pending, "corp");
      const payment = (
        numbered ? buildMatchPlayerOffer(paymentView) : paymentView
      ).pendingChoice!;
      expect(
        choicePromptPresentationLabel(payment, locale, presentations),
      ).toMatch(/Zugriff|access|accès/i);
      const paymentLabels = payment.options.map((o) =>
        choiceOptionPresentationLabel(payment, o, locale, presentations),
      );
      expect(paymentLabels[0]).toMatch(creditLabel(price));
      expect(paymentLabels[1]).toMatch(/Ablehnen|Decline|Refuser/);
      const targetView = getPlayerView(paid, "runner");
      const choice = (numbered ? buildMatchPlayerOffer(targetView) : targetView)
        .pendingChoice!;
      expect(
        choicePromptPresentationLabel(choice, locale, presentations),
      ).toMatch(/1/);
      expect(
        choicePromptPresentationLabel(choice, locale, presentations),
      ).toMatch(/Trash|trash|effacer/);
      expect(
        choice.options
          .map((o) =>
            choiceOptionPresentationLabel(choice, o, locale, presentations),
          )
          .join(" "),
      ).toContain(presentations[668]!.title);
      const nativeOwn = getPlayerView(own.state, "corp");
      const ownView = numbered ? buildMatchPlayerOffer(nativeOwn) : nativeOwn;
      const action = ownView.legalActions.find(
        (a) => a.type === "activated_card_ability" && a.source === own.source,
      )!;
      const label = boardCardActionLabel(
        ownView,
        action,
        presentations,
        locale,
      );
      expect(label).toMatch(creditLabel(amount));
      expect(label).toMatch(/trash|effacer/i);
      expect(label).not.toContain(presentations[CARD]!.title);
    }
  },
);
