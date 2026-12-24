import {
  accessibleCreditText,
  markupText,
  spacedMarkupText,
} from "../test-utils/markup";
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
  labyrinth,
  labyrinthEncounter,
} from "../../../tests/cards/labyrinth/fixture";
import { boardCardActionLabel } from "./action-board-ui";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const locales = [
  ["de", de, "Labyrinth", "insgesamt 3"],
  ["en", en, "Labyrinth", "3 in total"],
  ["fr", fr, "Labyrinthe", "3 au total"],
] as const;
it.each(
  [false, true].flatMap((temporary) =>
    [0, 3].flatMap((extra) =>
      locales.map((locale) => [temporary, extra, ...locale] as const),
    ),
  ),
)(
  "shows payment and marker changes (Dreff %s, extra %i) to both sides in %s",
  (temporary, extra, locale, messages, title, remaining) => {
    const f = labyrinthEncounter({
      amount: extra,
      credits: 4 + 2 * (1 + extra),
      temporary,
    });
    const cost = 1 + extra;
    let pumped = f.encounter;
    for (let i = 0; i < 4; i++)
      pumped = apply(
        pumped,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    expect(pumped.runner.credits).toBe(f.encounter.runner.credits - 4);
    let broken = pumped;
    for (let i = 0; i < 2; i++) {
      const before = broken;
      broken = apply(
        broken,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === f.breaker &&
          a.payload?.subroutineIndex === i,
      );
      expect(broken.runner.credits).toBe(before.runner.credits - cost);
      expect(broken.run?.brokenSubroutineIndexes).toContain(i);
    }
    expect(broken.runner.credits).toBe(0);
    expect(cardCounterAmount(broken, f.breaker, "rip")).toBe(
      extra ? extra - 1 : 0,
    );
    const passed = apply(broken, "runner", (a) => a.type === "continue_run");
    expect(passed.run).toBeDefined();
    expect(cardCounterAmount(passed, f.breaker, "rip")).toBe(extra || 1);
    const cards = listPublicCardViews();
    const card = cards.find((c) => c.cardDefinitionId === labyrinth)!;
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
    ]) {
      expect(typeLine).toContain(component);
    }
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
      const actions = view.legalActions.filter((a) => a.source === f.breaker);
      const offer = actions.find((a) => a.type === "break_subroutine");
      expect(offer?.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
        cost,
      );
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
      const breaks = view.publicEvents
        .slice(-3)
        .filter(
          (e) =>
            e.publicPayload.breakSubroutineTotalCost !== undefined ||
            e.publicPayload.breakSubroutineCreditCost !== undefined,
        );
      if (extra) expect(breaks).toHaveLength(2);
      for (const event of breaks) {
        expect(
          event.publicPayload.breakSubroutineTotalCost ??
            event.publicPayload.breakSubroutineCreditCost,
        ).toBe(cost);
        expect(event.publicPayload.breakSubroutineAdditionalCost ?? 0).toBe(
          extra,
        );
      }
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-3)}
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
      const body = spacedMarkupText(html);
      expect(body).toContain(title);
      expect(body).toContain(titles[decoder]!.title);
      expect(body).toContain(extra ? remaining : remaining.replace("3", "1"));
      const accessible = accessibleCreditText(html);
      if (extra)
        expect(accessible).toContain(
          translate("breakCost", { amount: cost }).replace(/\.$/u, ""),
        );
      else expect(accessible).toMatch(/1\s+(?:credit|crédit)/iu);
      const surchargeLabel = translate("breakSurcharge", { amount: 3 }).replace(
        /\.$/u,
        "",
      );
      if (extra) expect(accessible).toContain(surchargeLabel);
      else expect(accessible).not.toContain(surchargeLabel);
      expect(view.run).toBeDefined();
    }
  },
);
