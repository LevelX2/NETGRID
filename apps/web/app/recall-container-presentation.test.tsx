import { accessibleCreditText } from "../test-utils/markup";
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
    const chosen = paid.pendingChoice!.options.find((o) => o.value === f.hardware[0])!;
    const alternative = paid.pendingChoice!.options.find((o) => o.value === f.hardware[1])!;
    const resolved = applyChoice(paid, "runner", chosen.id);
    const alternateResolved = applyChoice(paid, "runner", alternative.id);
    expect(pending.pendingChoice?.sourceCardInstanceId).toBe(f.source);
    expect(paid.corp.credits).toBe(pending.corp.credits - price);
    for (const [result, target, kept] of [
      [resolved, f.hardware[0]!, f.hardware[1]!],
      [alternateResolved, f.hardware[1]!, f.hardware[0]!],
    ] as const) {
      expect(result.runner.heap).toContain(target);
      expect(result.runner.rig.hardware).not.toContain(target);
      expect(result.runner.rig.hardware).toContain(kept);
      expect(result.corp.credits).toBe(paid.corp.credits);
      expect(result.pendingChoice).toBeUndefined();
    }
    const declined = applyChoice(pending, "corp", "decline");
    expect(declined.corp.credits).toBe(pending.corp.credits);
    expect(declined.runner.rig.hardware).toEqual(pending.runner.rig.hardware);
    const own = fixture({ rezzed: true, runnerTurn: false, credits: 0 });
    const cashed = cashOut(own.state, own.source);
    expect(cashed.corp.credits).toBe(own.state.corp.credits + amount);
    expect(cashed.corp.archives).toContain(own.source);
    for (const [mode, state] of [
      ["opened", pending],
      ["paid", paid],
      ["resolved", resolved],
      ["alternate", alternateResolved],
      ["declined", declined],
      [
        "trashed",
        apply(resolved, "runner", (a) => a.type === "trash_accessed_card"),
      ],
      ["cashout", cashed],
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
        const text = accessibleCreditText(html);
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
        if (mode === "resolved" || mode === "alternate") {
          expect(text).toContain(presentations[mode === "resolved" ? 668 : 644]!.title);
          expect(text).not.toContain(presentations[mode === "resolved" ? 644 : 668]!.title);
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
      const pay = payment.options.find((o) => o.metadata?.creditCost === price)!;
      const decline = payment.options.find((o) => o.id !== pay.id)!;
      expect(choiceOptionPresentationLabel(payment, pay, locale, presentations)).toMatch(creditLabel(price));
      expect(choiceOptionPresentationLabel(payment, decline, locale, presentations)).toMatch(/Ablehnen|Decline|Refuser/);
      const targetView = getPlayerView(paid, "runner");
      const choice = (numbered ? buildMatchPlayerOffer(targetView) : targetView)
        .pendingChoice!;
      expect(
        choicePromptPresentationLabel(choice, locale, presentations),
      ).toMatch(/1/);
      expect(
        choicePromptPresentationLabel(choice, locale, presentations),
      ).toMatch(/Trash|trash|effacer/);
      for (const target of f.hardware) {
        const option = choice.options.find((o) => o.card?.instanceId === target)!;
        const id = paid.cardInstances[target]!.definitionId;
        expect(choiceOptionPresentationLabel(choice, option, locale, presentations)).toContain(presentations[id]!.title);
      }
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
