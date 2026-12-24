import { markupText, accessibleCreditText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  decoder,
  dreffVariableAccessFixture,
  pumpVariableDecoder,
  variableAccessCode,
  variableAccessFixture,
} from "../../../tests/cards/variable-access-code/fixture";
import { boardCardActionLabel } from "./action-board-ui";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const locales = [
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const;
it.each(
  [false, true].flatMap((temporary) =>
    [0, 3].flatMap((extra) =>
      locales.map((locale) => [temporary, extra, ...locale] as const),
    ),
  ),
)(
  "shows payment and marker changes (Dreff %s, extra %i) to both sides in %s",
  (temporary, extra, locale, messages) => {
    const f = (temporary ? dreffVariableAccessFixture : variableAccessFixture)({
      marks: extra ? [2, 1] : [0, 0],
    });
    const cost = 1 + extra;
    const pumped = pumpVariableDecoder(f.encounter, f.primary);
    const broken = apply(
      pumped,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.primary,
    );
    const passed = apply(broken, "runner", (a) => a.type === "continue_run");
    expect(pumped.runner.credits - broken.runner.credits).toBe(cost);
    expect(cardCounterAmount(broken, f.primary, "rip")).toBe(extra ? 2 : 0);
    expect(cardCounterAmount(broken, f.secondary, "rip")).toBe(extra ? 1 : 0);
    const remaining = extra ? 3 : 1;
    expect(cardCounterAmount(passed, f.primary, "rip")).toBe(remaining);
    expect(cardCounterAmount(passed, f.secondary, "rip")).toBe(extra ? 1 : 0);
    const cards = listPublicCardViews();
    const card = cards.find((c) => c.cardDefinitionId === variableAccessCode)!;
    const titles = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const classify = createTranslator({
      locale,
      messages,
      namespace: "Cards.classification",
      onError(e) {
        throw e;
      },
    });
    const typeLine = formatCardTypeLine(
      { type: card.cardType, subtypes: card.subtypes },
      classify,
      locale,
    );
    for (const component of [
      classify("type.ice"),
      classify("subtype.code_gate"),
      classify("subtype.rip"),
    ])
      expect(typeLine).toContain(component);
    const title = titles[variableAccessCode]!.title;
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
      onError(e) {
        throw e;
      },
    });
    const native = getPlayerView(pumped, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === f.primary);
      const offer = actions.find((a) => a.type === "break_subroutine");
      expect(offer?.costs[0]?.credits).toBe(cost);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CardActionsPopover
            actions={actions}
            anchorRef={{ current: null }}
            disabled={false}
            actionLabelForAction={(a) =>
              boardCardActionLabel(view, a, titles, locale)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      const label = boardCardActionLabel(view, offer!, titles, locale);
      if (extra && !temporary) expect(label).toContain(title);
      expect(markupText(markup)).toContain(label);
    }
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(passed, side);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-2)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const normalize = (text: string) =>
        text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
      const body = normalize(accessibleCreditText(html));
      expect(body).toContain(title);
      expect(body).toContain(titles[decoder]!.title);
      const events = view.publicEvents.slice(-2);
      const breakReceipt = events.find(
        (e) => e.publicPayload.actionType === "break_subroutine",
      )?.publicPayload;
      expect(breakReceipt?.breakerCreditsPaid).toBe(cost);
      expect(breakReceipt?.breakSubroutineAdditionalCost ?? 0).toBe(extra);
      expect(body).toContain(
        normalize(
          translate("counterMutationAdded", {
            changed: 1,
            counter: translate("counter_rip", { amount: 1 }),
            target: titles[decoder]!.title,
            remaining,
          }),
        ),
      );
      const surchargeLabel = normalize(
        translate("breakSurcharge", { amount: 3 }),
      );
      if (extra) {
        expect(body).toContain(
          normalize(translate("breakCost", { amount: cost })),
        );
        expect(body).toContain(surchargeLabel);
      } else {
        expect(body).not.toContain(surchargeLabel);
      }
      expect(view.run).toBeDefined();
    }
  },
);
