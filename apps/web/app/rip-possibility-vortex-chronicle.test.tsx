import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  decoder,
  vortex,
  vortexEncounter,
} from "../../../tests/cards/possibility-vortex/fixture";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1");
const advance = (s: ReturnType<typeof vortexEncounter>["encounter"]) =>
  apply(s, "runner", (a) => a.type === "continue_run");

it.each([
  ["de", de, "ICE – Code Gate / RIP"],
  ["en", en, "ICE – Code Gate / RIP"],
  ["fr", fr, "Glace – Porte de code / RIP"],
] as const)(
  "shows the choice, effective result and absent prerequisite in %s",
  (locale, messages, line) => {
    const pos = vortexEncounter({ amount: 1, temporary: true });
    const opened = advance(pos.encounter);
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const card = titles[vortex]!;
    const target = titles[decoder]!.title;
    const classify = createTranslator({
      locale,
      messages,
      namespace: "Cards.classification",
    });
    const typeLine = formatCardTypeLine(
      { type: card.cardType, subtypes: card.subtypes },
      classify,
      locale,
    );
    for (const classification of line.split(/ [–/] /u))
      expect(typeLine).toContain(classification);
    const view = getPlayerView(opened, "corp");
    const targets = [pos.breaker, pos.secondBreaker];
    expect(opened.pendingChoice!.options.map(o => o.value).sort()).toEqual([...targets].sort());

    for (const offerView of [view, buildMatchPlayerOffer(view)]) {
      const choice = offerView.pendingChoice!;
      const action = offerView.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!;
      expect(choice.options.map((o) => o.value).sort()).toEqual(
        targets.map(id => publicInstallationOf(opened, id)).sort(),
      );
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CatalogCardPresentationsProvider value={titles}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: true,
              }}
            >
              <CardChoicePanel
                choice={choice}
                action={action}
                view={offerView}
                disabled={false}
                highlighted={false}
                enrichCard={(value) => value}
                onChoiceOptions={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(plain(html)).toContain(
        choicePromptPresentationLabel(view.pendingChoice!, locale),
      );
      expect(plain(html)).toContain(target);
      expect(plain(html)).toContain("1 RIP");
    }

    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const absent = vortexEncounter({ amount: 0 });
    const none = advance(absent.encounter);
    expect(none.cardInstances[absent.breaker]!.counters?.rip ?? 0).toBe(absent.encounter.cardInstances[absent.breaker]!.counters?.rip ?? 0);
    expect(none.cardInstances[absent.secondBreaker]!.counters?.rip ?? 0).toBe(absent.encounter.cardInstances[absent.secondBreaker]!.counters?.rip ?? 0);
    for (const side of ["runner", "corp"] as const) {
      const chronicle = (state: typeof opened, n: number) =>
        plain(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={getPlayerView(state, side).publicEvents.slice(-n)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      const expected = (
        key: Parameters<typeof details>[0],
        args: Record<string, string | number>,
      ) => details(key, args).replace(/\s+([:.;])/gu, "$1");
      expect(chronicle(opened, 1)).toContain(
        expected("breakerRipCounterChoice", { source: card.title, amount: 1 }),
      );
      for (const [id, total] of [
        [pos.breaker, 1],
        [pos.secondBreaker, 2],
      ] as const) {
        const resolved = applyChoice(opened, "corp", "card_" + id);
        const other = id === pos.breaker ? pos.secondBreaker : pos.breaker;
        expect(resolved.cardInstances[id]!.counters?.rip ?? 0).toBe(total);
        expect(resolved.cardInstances[other]!.counters?.rip ?? 0).toBe(opened.cardInstances[other]!.counters?.rip ?? 0);
        expect(chronicle(resolved, 1)).toContain(
          expected("breakerRipCounterResult", {
            source: card.title,
            target,
            amount: 1,
            total,
          }),
        );
      }
      expect(chronicle(none, 1)).toContain(
        expected("breakerRipCounterNotPlaced", { source: card.title }),
      );
    }
  },
);
