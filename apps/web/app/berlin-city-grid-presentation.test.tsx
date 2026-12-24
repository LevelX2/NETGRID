import { markupText, markupElementTexts } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  fixture,
  localIce,
  activate,
  place,
  apply,
  offered,
} from "../../../tests/chrysalid-matrix/berlin-city-grid/fixture";
import { moveCorpCardCopyToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders sacrifice variants, private choice and actual public chronology in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const wrap = (child: React.ReactNode) =>
      renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
          onError={(e) => {
            throw e;
          }}
        >
          <CatalogCardPresentationsProvider value={cards}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: false,
              }}
            >
              {child}
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
    const f = fixture();
    const root = moveCorpCardCopyToHq(f.state, 118);
    f.state = apply(
      f.state,
      offered(
        f.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === root &&
          a.payload?.serverId === "r1",
      ),
    );
    const ice = localIce(f.state);
    for (const view of [
      getPlayerView(f.state, "corp"),
      buildMatchPlayerOffer(getPlayerView(f.state, "corp")),
    ]) {
      const actions = view.legalActions.filter(
        (a) => a.source === f.source && a.type === "activated_card_ability",
      );
      expect(actions).toHaveLength(3);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, cards, locale),
      );
      expect(new Set(labels).size).toBe(3);
      for (let i = 0; i < actions.length; i++) {
        expect(labels[i]).not.toContain(cards[1018]!.title);
        expect(
          runAwareActionButtonLabel(view, actions[i]!, cards, locale),
        ).toBe(labels[i]);
        expect(labels[i]).toMatch(
          /Entwicklungsmarker|advancement counters|pions avancement/,
        );
      }
      const html = wrap(
        <CardActionsPopover
          actions={actions}
          anchorRef={{ current: null }}
          disabled={false}
          actionLabelForAction={(a) =>
            boardCardActionLabel(view, a, cards, locale)
          }
          onAction={() => {}}
        />,
      );
      const menus = markupElementTexts(html, "button", { name: "role", value: "menuitem" });
      expect(menus).toHaveLength(3);
      expect(menus.join(" ")).toContain("ICE 1");
      expect(menus.join(" ")).toContain("4");
    }
    for (const sacrifice of [f.source, ice, root]) {
      const start = f.state.eventLog.length;
      const opened = activate(f.state, f.source, sacrifice);
      for (const view of [
        getPlayerView(opened, "corp"),
        buildMatchPlayerOffer(getPlayerView(opened, "corp")),
      ]) {
        const html = wrap(
          <CardChoicePanel
            choice={view.pendingChoice!}
            action={view.legalActions.find((a) => a.type === "resolve_choice")!}
            view={view}
            disabled={false}
            highlighted={false}
            enrichCard={(c) => c}
            onChoiceOptions={() => {}}
          />,
        );
        expect(html).toContain(cards[426]!.title);
        expect(html).toContain(cards[1018]!.title);
      }
      expect(
        getPlayerView(opened, "runner").pendingChoice?.options ?? [],
      ).toHaveLength(0);
      expect(opened.corp.archives).toContain(sacrifice);
      expect(opened.corp.credits).toBe(f.state.corp.credits - 4);
      expect(opened.pendingChoice?.options.some((o) => o.value === f.target + ":1")).toBe(true);
      const done = place(opened, f.target);
      expect(done.cardInstances[f.target]!.advancementCounters).toBe(
        opened.cardInstances[f.target]!.advancementCounters + 1,
      );
      expect(done.corp.servers.find((s) => s.id === "r1")?.root).toContain(f.target);
      expect(done.pendingChoice).toBeUndefined();
      for (const snapshot of [opened, done])
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
          const html = wrap(
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />,
          );
          const text = markupText(html);
          expect(text).toContain(cards[1018]!.title);
          expect(text).not.toContain(cards[426]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          expect(text).toMatch(/trash|effac|Trash/i);
          if (sacrifice === ice) expect(text).toContain(cards[635]!.title);
          if (sacrifice === root) expect(text).toContain(cards[118]!.title);
          expect(text).toContain("4");
          if (snapshot === done) expect(text).toMatch(/1 (auf|on|sur)/);
          expect(html).not.toContain(f.target);
          expect(html).not.toMatch(/\/api\/card-images\/426(?:\b|\/)/);
          expect(events.some((e) => JSON.stringify(e.publicPayload).includes('"'+f.target+'"'))).toBe(false);
        }
    }
    const install = fixture(false);
    const old = moveCorpCardCopyToHq(install.state, 586);
    install.state = apply(
      install.state,
      offered(
        install.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === old &&
          a.payload?.serverId === "r1",
      ),
    );
    const start = install.state.eventLog.length;
    const installed = apply(
      install.state,
      offered(
        install.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === install.source &&
          a.payload?.serverId === "r1",
      ),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(installed, side).publicEvents.slice(start);
      const html = wrap(
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={cards}
          displayMode="text-card"
          detailMode="simple"
          cardLanguage={locale}
          onFocusCard={() => {}}
        />,
      );
      const text = markupText(html);
      expect(text).toContain(cards[1018]!.title);
      expect(text).toContain(cards[586]!.title);
      expect(text).toContain("3");
      expect(text).not.toContain(cards[426]!.title);
      expect(text).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
      );
    }
    const cleanup = fixture();
    cleanup.state.corp.credits = 30;
    const capacity = moveCorpCardCopyToHq(cleanup.state, 573);
    cleanup.state = apply(
      cleanup.state,
      offered(
        cleanup.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === capacity &&
          a.payload?.serverId === "r1",
      ),
    );
    const node = moveCorpCardCopyToHq(cleanup.state, 524);
    cleanup.state = apply(
      cleanup.state,
      offered(
        cleanup.state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === node &&
          a.payload?.serverId === "r1",
      ),
    );
    const cleanupStart = cleanup.state.eventLog.length;
    const cleanupOpened = activate(cleanup.state, cleanup.source, capacity);
    expect(
      getPlayerView(cleanupOpened, "runner").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const choice = cleanupOpened.pendingChoice!;
    const afterCleanup = apply(
      cleanupOpened,
      offered(cleanupOpened, "corp", (a) => a.type === "resolve_choice"),
      { choiceId: choice.choiceId, selectedOptionIds: [choice.options[0]!.id] },
    );
    const cleanupDone = place(afterCleanup, cleanup.target);
    for (const snapshot of [cleanupOpened, afterCleanup, cleanupDone])
      for (const side of ["corp", "runner"] as const) {
        const html = wrap(
          <ChroniclePanel
            events={getPlayerView(snapshot, side).publicEvents.slice(
              cleanupStart,
            )}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />,
        );
        const text = markupText(html);
        expect(text).toContain(cards[1018]!.title);
        expect(text).toContain(cards[573]!.title);
        expect(text).toContain("4");
        expect(text).not.toContain(cards[426]!.title);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
        if (snapshot !== cleanupOpened)
          expect(text).toContain(cards[524]!.title);
        if (snapshot === cleanupDone) expect(text).toMatch(/1 (auf|on|sur)/);
      }
  },
);
