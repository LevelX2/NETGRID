import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SEALED_RECIPE, type SealedSessionView } from "@netgrid/decks";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import {
  DeckBuilderPreview,
  DeckLibraryCard,
  DeckTableLibraryCard,
} from "./DeckBuilderCards";
import {
  DeckWorkspaceSelection,
  DeckWorkspaceNavigation,
  sealedNavigationSessions,
} from "./DeckWorkspaceNavigation";
import { sealedEmptyDraftName } from "./sealed-empty-draft-name";
import { sealedCopyErrorKey } from "./sealed-editor-feedback";
import { AccountClientError } from "../account/account-client";
import { SealedBuildControls } from "../match-start/SealedBuildControls";
import { SealedEditorStatus } from "./SealedEditorStatus";
import { SealedPlayControls } from "../match-start/SealedPlayControls";
import type { EditableDeck } from "./deck-table-model";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const card: CatalogDeckCard = {
  catalogCardId: 404,
  side: "corp",
  title: "TestAgenda",
  type: "agenda",
  subtypes: [],
  unique: false,
  faction: "neutral",
  setId: "originalset-v1",
  setName: "Original",
  collectorNumber: "192",
  numeric: { agendaPoints: 2 },
  text: "",
  statuses: { catalog_ready: true, playable: true, deck_legal: true },
};
const draft: EditableDeck = {
  deckId: "draft",
  deckVersion: "1",
  name: "My private agenda",
  side: "corp",
  identityCardId: 3,
  cardPoolSnapshotId: "pool",
  formatProfileId: "unlimited",
  cards: [{ cardId: 404, quantity: 2 }],
  createdAt: "2026-12-27T00:00:00Z",
  updatedAt: "2026-12-27T00:00:00Z",
};
const view: SealedSessionView = {
  sessionId: "session-abcdef12",
  poolId: JSON.stringify(["session-abcdef12", "pool", 0]),
  createdAt: "2026-12-27T00:00:00Z",
  initialSide: "corp",
  status: "building",
  recipe: DEFAULT_SEALED_RECIPE,
  participant: 0,
  requiredSides: ["corp"],
  matchCardPool: "originalset",
  possession: [{ cardId: 404, quantity: 2 }],
  boosterCards: [],
  vitalPack: null,
  diagnostics: {
    corpCards: 2,
    runnerCards: 0,
    agendaPoints: 4,
    requiredSides: ["corp"],
    missingRequiredDeck: true,
    reviewedBreakerCopies: { wall: 0, "code-gate": 0, sentry: 0 },
  },
  registrations: [],
  drafts: [{ draftId: "draft", version: 1, deck: draft }],
  serverTime: "2026-12-27T00:00:00Z",
  build: {
    settings: {
      timing: "sync",
      initialMinutes: 30,
      betweenMinutes: 10,
      matchFormat: "fixed_pairing_repeat",
      gamesPlanned: 3,
      deckChange: true,
      allowFallback: false,
    },
    phase: "initial",
    state: "building",
    poolVisible: true,
    deadlineAt: "2026-12-27T00:30:00Z",
    ownReady: false,
    ownStarted: true,
    selectedDrafts: [],
  },
};
const render = (
  node: React.ReactNode,
  locale: "de" | "en" | "fr" = "en",
  messages = en,
) =>
  renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages} timeZone="UTC">
      {node}
    </IntlProvider>,
  );
const origin = { quantity: 2, booster: 1, vital: 1 };
const status = (current: SealedSessionView, selected = draft) => (
  <SealedEditorStatus
    view={current}
    selected={selected}
    cardDetailsById={{ 404: card }}
    actions={<button>Register exactly here</button>}
  />
);

describe("Sealed visible editor context, quantity and origin", () => {
  it.each([
    ["de", de, "Partie 1 von 3", "2 / 45 Karten", "4 / 18 Agendapunkte"],
    ["en", en, "Game 1 of 3", "2 / 45 cards", "4 / 18 agenda points"],
    ["fr", fr, "Partie 1 sur 3", "2 / 45 cartes", "4 / 18 points de projet"],
  ] as const)(
    "shows server-bound build context and draft progress in %s",
    (locale, messages, round, cards, agenda) => {
      const html = render(status(view), locale, messages);
      expect(html).toContain(round);
      expect(html).toContain(cards);
      expect(html).toContain(agenda);
      expect(html).toContain(
        messages.Sealed.statusPool.replace("{id}", "abcdef12"),
      );
      expect(html).not.toContain("pool&quot;,0]");
      expect(html).toContain(draft.name);
      expect(html).toContain('data-testid="sealed-build-remaining"');
      expect(html).toContain(messages.Sealed.statusClock);
      expect(html).toMatch(
        /class="sealedStatusActions"><button>Register exactly here/,
      );
    },
  );

  it("never renders hidden pool or draft facts before shared build start", () => {
    // Even if passed stale UI state, the authoritative visibility gate wins.
    const html = render(
      status({
        ...view,
        build: { ...view.build!, poolVisible: false, state: "waiting" },
      }),
    );
    // The participant's own encounter identifier is already known; only the
    // private pool/draft contents remain hidden until authoritative start.
    expect(html).toContain("abcdef12");
    expect(html).not.toContain("pool&quot;,0]");
    expect(html).not.toContain(draft.name);
    expect(html).not.toContain("2 / 45 cards");
    expect(html).not.toContain('data-testid="sealed-build-remaining"');
    expect(html).toContain(en.Sealed.statusState.waiting);
  });

  it("shows async and next-side context without inventing a build countdown or round index", () => {
    const next = {
      ...view,
      build: {
        ...view.build!,
        settings: { ...view.build!.settings, timing: "async" as const },
        phase: "between" as const,
        nextSide: "runner" as const,
      },
    };
    const runner = { ...draft, side: "runner" as const, cards: [] };
    const html = render(status(next, runner));
    expect(html).toContain("Runner");
    expect(html).toContain(en.Sealed.statusAsync);
    expect(html).toContain("Next game · series 3");
    expect(html).not.toContain('data-testid="sealed-build-remaining"');
    expect(html).not.toContain("agenda points");
    expect(
      render(
        <SealedEditorStatus
          view={next}
          selected={runner}
          cardDetailsById={{}}
          roundNumber={2}
        />,
      ),
    ).toContain("Game 2 of 3");
  });

  it.each([
    ["de", de, "Korp · Sealed · 27.12.26 · abcdef12"],
    ["en", en, "Corp · Sealed · 12/27/26 · abcdef12"],
    ["fr", fr, "Corpo · Sealed · 27/12/26 · abcdef12"],
  ] as const)(
    "names new empty drafts and distinguishes the real saved context in %s",
    (locale, messages, expected) => {
      const empty = { ...view, drafts: [] };
      expect(
        sealedEmptyDraftName(empty, "corp", messages.Sealed.corp, locale),
      ).toBe(expected);
      const named = {
        ...view,
        drafts: [
          { ...view.drafts[0]!, deck: { ...draft, name: "Manual name" } },
        ],
      };
      const proposed = sealedEmptyDraftName(
        named,
        "corp",
        messages.Sealed.corp,
        locale,
      );
      expect(proposed).toBe(expected + " · 2");
      expect(named.drafts[0]?.deck.name).toBe("Manual name");
      expect(
        sealedEmptyDraftName(
          {
            ...named,
            drafts: [
              ...named.drafts,
              {
                ...named.drafts[0]!,
                draftId: "other",
                deck: { ...draft, name: expected + " · 3" },
              },
            ],
          },
          "corp",
          messages.Sealed.corp,
          locale,
        ),
      ).toBe(expected + " · 4");
      const runner = sealedEmptyDraftName(
        named,
        "runner",
        messages.Sealed.runner,
        locale,
      );
      expect(runner).toContain(messages.Sealed.runner + " · Sealed");
      expect(runner.endsWith("abcdef12")).toBe(true);
      const html = render(
        <SealedEditorStatus
          view={view}
          selected={{ ...draft, side: "runner" }}
          cardDetailsById={{}}
          draftDirty
          mode="review"
        />,
        locale,
        messages,
      );
      expect(html).toContain(messages.Sealed.statusEditingSide);
      expect(html).toContain(
        messages.Sealed.initialSideLabel.replace(
          "{side}",
          messages.Sealed.corp,
        ),
      );
      expect(html).toContain(messages.Sealed.statusUnsavedDraft);
      const saved = render(status(view), locale, messages);
      expect(saved).toContain(messages.Sealed.statusSavedDraft);
    },
  );
  it.each([1, 2])(
    "renders exactly the %i real available preparations and placeholder only from personal workspace",
    (count) => {
      const other = {
        ...view,
        sessionId: "other-1234abcd",
        initialSide: "runner" as const,
      };
      const records = count === 1 ? [view] : [view, other];
      const closed = {
        ...view,
        sessionId: "closed",
        build: { ...view.build!, state: "cancelled" as const },
      };
      const sessions = sealedNavigationSessions([...records, closed], view);
      expect(sessions.map((s) => s.sessionId)).toEqual(
        records.map((s) => s.sessionId),
      );
      const active = render(
        <DeckWorkspaceSelection
          sessions={sessions}
          currentId={view.sessionId}
          disabled={false}
          onOpen={vi.fn()}
        />,
      );
      expect(active).not.toContain(en.Sealed.choosePreparation);
      expect(active.match(/<option /g)).toHaveLength(count);
      expect(active).toContain('aria-current="page"');
      const personal = render(
        <DeckWorkspaceSelection
          sessions={sessions}
          disabled={false}
          onOpen={vi.fn()}
        />,
      );
      expect(personal).toContain(en.Sealed.choosePreparation);
      expect(personal.match(/<option /g)).toHaveLength(count + 1);
      expect(sealedNavigationSessions([closed], closed)).toEqual([]);
      const nav = render(
        <DeckWorkspaceNavigation
          accountId="synthetic"
          current={view}
          onOpen={vi.fn()}
          onPersonal={vi.fn()}
          onPreparation={vi.fn()}
        />,
      );
      expect(nav).toContain(en.Sealed.returnToPreparation);
      expect(nav).toContain(en.Sealed.returnPreparationHelp);
      expect(nav).not.toContain(en.AppShell.navigation.recent);
    },
  );
  it("never resurrects a closed or absent encounter after a fresh successful list, preserving explicit destinations", () => {
    const closed = {
      ...view,
      build: { ...view.build!, state: "cancelled" as const },
    };
    const consumed = { ...view, build: { ...view.build!, consumed: true } };
    const other = { ...view, sessionId: "other-open" };
    expect(sealedNavigationSessions([closed, other], view, true)).toEqual([
      other,
    ]);
    expect(sealedNavigationSessions([consumed, other], view, true)).toEqual([
      other,
    ]);
    expect(sealedNavigationSessions([other], view, true)).toEqual([other]);
    // Pending, failed or never loaded list cannot prove closure.
    expect(sealedNavigationSessions([other], view, false)).toEqual([
      view,
      other,
    ]);
    const unavailable = render(
      <DeckWorkspaceSelection
        currentId={view.sessionId}
        sessions={[other]}
        disabled={false}
        onOpen={vi.fn()}
      />,
    );
    expect(unavailable).toContain(en.Sealed.preparationUnavailableInList);
    expect(unavailable).toContain(en.Sealed.openPreparation);
    expect(unavailable).not.toContain("<select");
    expect(unavailable).not.toContain(en.Sealed.choosePreparation);
    expect(unavailable).not.toContain("abcdef12");
    expect(
      render(
        <DeckWorkspaceSelection
          currentId={view.sessionId}
          sessions={[]}
          disabled={false}
          onOpen={vi.fn()}
        />,
      ),
    ).toContain(en.Sealed.preparationUnavailableInList);
  });
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "shows own and opposing cancel consent only in PvP and hides automatic Solo refresh (%s)",
    (locale, messages) => {
      const controls = (current: SealedSessionView) =>
        render(
          <SealedBuildControls
            view={current}
            busy={false}
            onAction={vi.fn()}
            onRefresh={vi.fn()}
          />,
          locale,
          messages,
        );
      expect(controls(view)).not.toContain(messages.Sealed.refresh);
      const own = {
        ...view,
        pvp: true as const,
        build: { ...view.build!, ownCancelRequested: true },
      };
      expect(controls(own)).toContain(messages.Sealed.ownCancelRequested);
      expect(controls(own)).toContain(messages.Sealed.refresh);
      const other = {
        ...view,
        pvp: true as const,
        build: { ...view.build!, opponentCancelRequested: true },
      };
      expect(controls(other)).toContain(messages.Sealed.peerCancelRequested);
      expect(controls(other)).toContain(messages.Sealed.agreeCancel);
      expect(controls(other)).not.toContain(messages.Sealed.ownCancelRequested);
      expect(controls({ ...view, invitationPending: true })).toContain(
        messages.Sealed.withdrawInvitation,
      );
    },
  );
  it("maps only the actual personal library limit to the Sealed copy-specific feedback", () => {
    expect(
      sealedCopyErrorKey(
        new AccountClientError("account_deck_limit_reached", "", 409),
      ),
    ).toBe("copyLibraryFull");
    expect(
      sealedCopyErrorKey(
        new AccountClientError("sealed_session_not_found", "", 404),
      ),
    ).toBe("requestFailed");
  });
  it("keeps a compact pool count between real quantity controls and origin in card detail", () => {
    const list = render(
      <DeckLibraryCard
        card={card}
        detail={card}
        quantity={2}
        poolOrigin={origin}
        selected
        onAdd={vi.fn()}
        onRemove={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    expect(list).toMatch(
      /<output[^>]*><small[^>]*><span aria-hidden="true">0 of 2<\/span>/,
    );
    expect(list).toContain("0 of 2 still available");
    expect(list).toContain("sealedPoolExhausted");
    expect(list).not.toContain("Booster 1, Vital 1");
    expect(list).toMatch(
      /<button[^>]*disabled=""[^>]*aria-label="Add TestAgenda"/i,
    );
    const preview = render(
      <DeckBuilderPreview
        card={card}
        detail={card}
        quantity={1}
        poolOrigin={origin}
        readOnly
        onAdd={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(preview).toContain("Origin: Booster 1, Vital 1");
    expect(preview).toContain("1 of 2");
    expect((preview.match(/<button[^>]*disabled=""/g) ?? []).length).toBe(2);
    const table = render(
      <DeckTableLibraryCard
        card={card}
        detail={card}
        quantity={1}
        poolOrigin={origin}
        selected
        readOnly
        overlapped={false}
        stackIndex={1}
        onSelect={vi.fn()}
      />,
    );
    expect(table).toContain("1 of 2");
    expect(table).toContain('tabindex="0"');
    expect(table).toContain('draggable="false"');
    expect(table).not.toContain("Booster 1, Vital 1");
  });

  it("renders specific gate feedback beside the blocked start action", () => {
    const html = render(
      <SealedPlayControls
        view={view}
        initialCorpBot="oldboy"
        blocked
        blockedReason="Capacity test reason"
        onStart={vi.fn()}
      />,
    );
    expect(html).toContain("Capacity test reason");
    expect(html).not.toContain(en.Sealed.startUnavailable);
    expect(html).toMatch(
      /<button[^>]*data-testid="sealed-start-match"[^>]*disabled=""/,
    );
  });
});
