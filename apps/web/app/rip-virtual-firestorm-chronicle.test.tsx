import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  firestorm,
  firestormEncounter,
} from "../../../tests/cards/virtual-firestorm/fixture";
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
const advance = (s: ReturnType<typeof firestormEncounter>["encounter"]) =>
  apply(s, "runner", (a) => a.type === "continue_run");

it.each([
  ["de", de, "ICE – Sentry / Killer / RIP"],
  ["en", en, "ICE – Sentry / Killer / RIP"],
  ["fr", fr, "Glace – Sentinelle / Tueur / RIP"],
] as const)(
  "shows two concrete program targets and their public removal in %s",
  (locale, messages, line) => {
    const pos = firestormEncounter({ amount: 2, temporary: true });
    const opened = advance(pos.encounter);
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const card = titles[firestorm]!;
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
    const targets = opened.pendingChoice!.options.filter(
      (o) => o.value !== pos.secondBreaker,
    );
    expect(targets.map(option => option.value).sort()).toEqual([pos.breaker, pos.nonBreaker].sort());
    const targetTitles = targets.map(
      (o) => titles[opened.cardInstances[String(o.value)]!.definitionId]!.title,
    );
    for (const offerView of [view, buildMatchPlayerOffer(view)]) {
      const choice = offerView.pendingChoice!;
      const action = offerView.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!;
      expect(choice).toMatchObject({ minSelections: 2, maxSelections: 2 });
      const eligible = [pos.breaker, pos.secondBreaker, pos.nonBreaker];
      expect(opened.pendingChoice!.options.map(option => option.value).sort()).toEqual([...eligible].sort());
      expect(choice.options.map(option => option.value).sort()).toEqual(eligible.map(id => publicInstallationOf(opened, id)).sort());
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
      for (const title of targetTitles) expect(plain(html)).toContain(title);
    }
    const resolved = applyAction(opened, {
      matchId: opened.matchId,
      side: "corp",
      actionId: view.legalActions.find((a) => a.type === "resolve_choice")!
        .actionId,
      clientKnownStateVersion: opened.stateVersion,
      idempotencyKey: "firestorm-chronicle",
      selectedChoices: {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: targets.map((o) => {
          if (typeof o.value !== "string") throw Error("Missing native program target");
          const targetRef = publicInstallationOf(opened, o.value);
          return view.pendingChoice!.options.find(option => option.value === targetRef)!.id;
        }),
      },
    });
    if (!resolved.ok) throw Error(resolved.error.message);
    const after = resolved.state;
    expect(after.runner.heap).toEqual(expect.arrayContaining([pos.breaker, pos.nonBreaker]));
    expect(after.runner.rig.programs).toContain(pos.secondBreaker);
    expect(after.runner.rig.programs).not.toContain(pos.breaker);
    expect(after.runner.rig.programs).not.toContain(pos.nonBreaker);
    for (const side of ["runner", "corp"] as const) {
      const content = plain(
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(after, side).publicEvents.slice(-2)}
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
      expect(content).toContain(card.title);
      for (const title of targetTitles) expect(content).toContain(title);
      expect(content).not.toContain("unknown");
    }
  },
);
