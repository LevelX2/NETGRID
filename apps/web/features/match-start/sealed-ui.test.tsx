import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SEALED_RECIPE, type SealedSessionView } from "@netgrid/decks";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { SealedStartPanel } from "./SealedStartPanel";
import {
  deckFitsSealedPool,
  sealedBoosterTotal,
  sealedCardOrigins,
  sealedPendingRequestKey,
  readOrCreateSealedRequest,
  confirmSealedRequest,
  sealedRecipeForSetup,
} from "./sealed-ui-model";
import {
  createSealed,
  registerSealedDraft,
  saveSealedDraft,
} from "./sealed-client";
import { initialDeckLibraryFilters } from "../decks/deck-library-filters";
import { SealedDeckEditor } from "../decks/SealedDeckEditor";
import { DeckEditorPanel } from "../decks/DeckEditorPanel";
import type { EditableDeck } from "../decks/deck-table-model";
import type { CatalogDeckCard } from "../catalog/catalog-types";

const ownCard: CatalogDeckCard = {
  catalogCardId: 404,
  side: "corp",
  title: "OwnAgendaExample",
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
const foreignCard: CatalogDeckCard = {
  ...ownCard,
  catalogCardId: 405,
  title: "ForeignAgendaShouldNotRender",
};
const drawn = {
  cardId: 404,
  printingId: "onr_v1_192_corporate-boon",
  setId: "originalset-v1",
  side: "corp",
  rarity: "vital",
} as const;
const pool: SealedSessionView = {
  sessionId: "synthetic-session",
  poolId: "synthetic-pool",
  createdAt: "2026-12-27T00:00:00Z",
  initialSide: "corp",
  status: "building",
  recipe: DEFAULT_SEALED_RECIPE,
  participant: 0,
  requiredSides: ["corp"],
  matchCardPool: "originalset",
  possession: [{ cardId: 404, quantity: 2 }],
  boosterCards: [
    {
      packId: "p",
      setId: "originalset-v1",
      profileRevision: "v1",
      patternId: "A",
      cards: [drawn],
    },
  ],
  vitalPack: {
    packId: "v",
    profileId: "original-vital",
    profileRevision: "v1",
    cards: [{ role: "agenda-2", card: drawn }],
  },
  diagnostics: {
    corpCards: 2,
    runnerCards: 0,
    agendaPoints: 4,
    requiredSides: ["corp"],
    missingRequiredDeck: true,
    reviewedBreakerCopies: { wall: 0, "code-gate": 0, sentry: 0 },
  },
  registrations: [],
  drafts: [
    {
      draftId: "private-draft",
      version: 1,
      deck: {
        deckId: "private-draft",
        deckVersion: "1",
        name: "Private deck",
        side: "corp",
        identityCardId: 3,
        cardPoolSnapshotId: "card-snapshot-0.8",
        formatProfileId: "unlimited",
        cards: [{ cardId: 404, quantity: 2 }],
        createdAt: "2026-12-27T00:00:00Z",
        updatedAt: "2026-12-27T00:00:00Z",
      },
    },
  ],
};

describe("Sealed preparation UI", () => {
  it.each([
    ["de", de, "150 Boosterkarten", "Kartenpool"],
    ["en", en, "150 booster cards", "card pool"],
    ["fr", fr, "150 cartes de boosters", "lot"],
  ] as const)(
    "shows the S1 defaults and real Classic quantity in %s",
    (locale, messages, total, word) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <SealedStartPanel
            csrf="synthetic"
            accountId="synthetic-account"
            allowed
            initialSide="random"
            swap={false}
            format="unlimited"
            onOpen={vi.fn()}
            configuration={
              <span data-testid="existing-side-rules">Side &amp; rules</span>
            }
          />
        </IntlProvider>,
      );
      expect(html).toContain(total);
      expect(html).toContain('data-testid="existing-side-rules"');
      expect(html).toContain(word);
      expect(html).toContain(messages.Sealed.preview);
      expect(html).toContain('data-testid="sealed-booster-classic"');
      expect(html.match(/class="sealedPack"/g)).toHaveLength(6);
      expect(html.match(/class="sealedStepper"/g)).toHaveLength(6);
      expect(html).not.toContain('class="sealedInviteEntry"');
      expect(html).toMatch(
        /<button(?=[^>]*data-testid="sealed-entry-new")(?=[^>]*aria-pressed="true")/,
      );
      expect(html).toContain(messages.Sealed.entryInvite);
      expect(html).toContain(messages.Sealed.entryResume);
      expect(html).not.toContain('data-testid="sealed-invitation-code"');
      expect(html).toMatch(
        /<button(?=[^>]*data-testid="sealed-opponent-solo")(?=[^>]*aria-pressed="true")/,
      );
      expect(html).toMatch(
        /<button(?=[^>]*data-testid="sealed-fixed")(?=[^>]*aria-pressed="true")/,
      );
      expect(html).toContain('value="async" selected=""');
      expect(html).toContain('value="none" selected=""');
      expect(html).not.toContain(
        'class="matchStartSection sealedMatchSection"',
      );
      expect(html).toMatch(
        /<button(?=[^>]*data-testid="sealed-create")(?=[^>]*disabled="")[^>]*>/,
      ); // no create until the server has previewed the recipe
    },
  );
  it("uses literal booster cardinality and preserves random selection for the server", () => {
    expect(sealedBoosterTotal({ classic: 15 })).toBe(120);
    expect(
      sealedBoosterTotal({ "originalset-v1": 10, "chrysalid-matrix": 2 }),
    ).toBe(180);
    const recipe = sealedRecipeForSetup(
      { classic: 15 },
      "none",
      "runner",
      true,
    );
    expect(recipe.boosters).toEqual([
      { setId: "classic", revision: "v1", count: 15 },
    ]);
    expect(recipe.vital).toBeNull();
    expect(recipe.sides).toBe("side-swap");
    expect(recipe.corpParticipant).toBe(1);
  });
  it("caps aggregate quantities and required sides and shows only own titles with origin counts", () => {
    const origins = sealedCardOrigins(pool);
    expect(origins[404]).toEqual({ quantity: 2, booster: 1, vital: 1 });
    const sides = { 404: { side: "corp" }, 405: { side: "corp" } };
    const fit = (
      cards: { cardId: number; quantity: number }[],
      side: "corp" | "runner" = "corp",
    ) => deckFitsSealedPool({ cards, side }, origins, ["corp"], sides);
    expect(
      fit([
        { cardId: 404, quantity: 1 },
        { cardId: 404, quantity: 1 },
      ]),
    ).toBe(true);
    expect(
      fit([
        { cardId: 404, quantity: 2 },
        { cardId: 404, quantity: 1 },
      ]),
    ).toBe(false);
    expect(fit([{ cardId: 405, quantity: 1 }])).toBe(false);
    expect(fit([{ cardId: 404, quantity: 1 }], "runner")).toBe(false);
    const html = renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <SealedDeckEditor
          initial={pool}
          onCopyToPersonal={vi.fn()}
          csrf="synthetic"
          playableCards={[ownCard, foreignCard]}
          cardDetailsById={{ 404: ownCard, 405: foreignCard }}
          catalogStatus="ready"
          onRetryCatalog={vi.fn()}
        />
      </IntlProvider>,
    );
    expect(html).toContain("OwnAgendaExample");
    expect(html).not.toContain("ForeignAgendaShouldNotRender");
    expect(html).toContain("2 of 2");
    expect(html).toContain("Origin: Booster 1, Vital 1");
    expect(html).toContain("Private deck");
    expect(html).toContain("Walls 0, Code Gates 0, Sentries 0");
    expect(html).toContain('data-testid="sealed-register"');
  });
  it("keeps a pending allocation ID across reopening, scoped to one account and recipe", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
    };
    const key = sealedPendingRequestKey("account-a", "recipe-x");
    expect(readOrCreateSealedRequest(storage, key, () => "request-a")).toBe(
      "request-a",
    );
    expect(
      readOrCreateSealedRequest(storage, key, () => "would-mint-new"),
    ).toBe("request-a");
    const other = sealedPendingRequestKey("account-b", "recipe-x");
    expect(readOrCreateSealedRequest(storage, other, () => "request-b")).toBe(
      "request-b",
    );
    confirmSealedRequest(storage, key, "wrong");
    expect(storage.getItem(key)).toBe("request-a");
    confirmSealedRequest(storage, key, "request-a");
    expect(storage.getItem(key)).toBeNull();
    expect(storage.getItem(other)).toBe("request-b");
    expect(readOrCreateSealedRequest(storage, key, () => "request-new")).toBe(
      "request-new",
    );
  });
  it("writes no claimed owner, possession, private seed or snapshot to the server", async () => {
    const f = vi
      .fn<typeof fetch>()
      .mockImplementation(
        async () =>
          new Response(JSON.stringify({ session: pool }), { status: 200 }),
      );
    await createSealed(
      {
        recipe: DEFAULT_SEALED_RECIPE,
        initialSide: "random",
        requestId: "stable-request",
      },
      "csrf",
      f,
    );
    await saveSealedDraft(
      pool.sessionId,
      "private-draft",
      { name: "A", side: "corp", cards: [{ cardId: 404, quantity: 2 }] },
      1,
      "csrf",
      f,
    );
    await registerSealedDraft(pool.sessionId, "private-draft", 2, "csrf", f);
    expect(
      f.mock.calls.map((call) => JSON.parse(String(call[1]?.body))),
    ).toEqual([
      {
        recipe: DEFAULT_SEALED_RECIPE,
        initialSide: "random",
        requestId: "stable-request",
      },
      {
        draft: {
          name: "A",
          side: "corp",
          cards: [{ cardId: 404, quantity: 2 }],
        },
        expectedVersion: 1,
      },
      { draftId: "private-draft", expectedVersion: 2 },
    ]);
    for (const call of f.mock.calls) {
      expect(call[1]?.credentials).toBe("include");
      expect(new Headers(call[1]?.headers).get("x-netgrid-csrf")).toBe("csrf");
    }
  });
});

it("does not offer deck editing again after a normal match has been created", () => {
  const html = renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <SealedDeckEditor
        initial={{ ...pool, matchId: "started-match" }}
        onCopyToPersonal={vi.fn()}
        csrf="synthetic"
        playableCards={[ownCard, foreignCard]}
        cardDetailsById={{ 404: ownCard, 405: foreignCard }}
        catalogStatus="ready"
        onRetryCatalog={vi.fn()}
      />
    </IntlProvider>,
  );
  expect(html).toContain(en.Sealed.startAlreadyCreated);
  expect(html).not.toContain("OwnAgendaExample");
  expect(html).not.toContain('data-testid="sealed-register"');
  expect(html).not.toContain(en.Decks.editor.newCorpDeck);
});

it("does not render a pool or editor before the authoritative synchronous start, and locks fixed decks between games", () => {
  const settings = {
    timing: "sync",
    initialMinutes: 30,
    deckChange: false,
    betweenMinutes: 10,
    allowFallback: false,
    matchFormat: "fixed_pairing_repeat",
    gamesPlanned: 2,
  } as const;
  const waiting = {
    ...pool,
    build: {
      settings,
      phase: "initial",
      state: "waiting",
      poolVisible: false,
      ownReady: false,
      ownStarted: false,
      selectedDrafts: [],
    },
  } as const;
  const rendered = (initial: SealedSessionView) =>
    renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <SealedDeckEditor
          initial={initial}
          onCopyToPersonal={vi.fn()}
          csrf="synthetic"
          playableCards={[ownCard, foreignCard]}
          cardDetailsById={{ 404: ownCard, 405: foreignCard }}
          catalogStatus="ready"
          onRetryCatalog={vi.fn()}
        />
      </IntlProvider>,
    );
  const hidden = rendered(waiting);
  expect(hidden).toContain('data-testid="sealed-build-begin"');
  expect(hidden).not.toContain('data-testid="sealed-controls-toggle"');
  expect(hidden).not.toMatch(/class="sealedControlBody"[^>]*hidden/);
  expect(hidden).not.toContain(en.Sealed.expirySelectionHelp);
  const between = rendered({
    ...pool,
    matchId: "completed",
    build: {
      ...waiting.build,
      settings: { ...settings, deckChange: true },
      phase: "between",
      poolVisible: true,
      previousMatchId: "completed",
      nextSide: "corp",
    },
  });
  expect(between).toContain(en.Sealed.statusState.waiting);
  expect(between).not.toContain(en.Sealed.registrationLocked);
  expect(hidden).not.toContain("OwnAgendaExample");
  expect(hidden).not.toContain("Private deck");
  expect(hidden).not.toContain('data-testid="sealed-register"');
  const fixed = rendered({
    ...pool,
    matchId: "completed",
    build: {
      ...waiting.build,
      phase: "between",
      state: "frozen",
      poolVisible: true,
      ownReady: true,
      previousMatchId: "completed",
      nextSide: "corp",
    },
  });
  expect(fixed).toContain(en.Sealed.fixedDecks);
  expect(fixed).toContain(en.Sealed.soloPostponeSeries);
  expect(fixed).not.toContain(en.Sealed.postponeSeries);
  expect(fixed).not.toContain(en.Decks.editor.newCorpDeck);
  expect(fixed).not.toContain("OwnAgendaExample");
});

describe("S6 one registration and adjacent own-deck feedback", () => {
  const runnerCard: CatalogDeckCard = {
    ...ownCard,
    side: "runner",
    type: "program",
    catalogCardId: 7,
    title: "OwnRunnerProgram",
  };
  const settings = {
    timing: "async",
    initialMinutes: 30,
    deckChange: true,
    betweenMinutes: 10,
    allowFallback: false,
    matchFormat: "rules_match",
  } as const;
  function sample(
    side: "corp" | "runner",
    quantity: number,
    owned: number,
    frozen = false,
  ): SealedSessionView {
    const card = side === "corp" ? ownCard : runnerCard;
    return {
      ...pool,
      initialSide: side,
      requiredSides: [side],
      possession: [{ cardId: card.catalogCardId, quantity: owned }],
      boosterCards: [],
      vitalPack: null,
      diagnostics: {
        ...pool.diagnostics,
        corpCards: side === "corp" ? owned : 0,
        runnerCards: side === "runner" ? owned : 0,
        missingRequiredDeck: false,
      },
      drafts: [
        {
          ...pool.drafts[0]!,
          deck: {
            ...pool.drafts[0]!.deck,
            side,
            cards: [{ cardId: card.catalogCardId, quantity }],
            validationStatus: quantity >= 45 ? "valid" : "invalid",
          },
        },
      ],
      status: frozen ? "registered" : "building",
      registrations: frozen
        ? [{ side, draftId: "private-draft", draftVersion: 1 }]
        : [],
      build: {
        settings,
        phase: "initial",
        state: frozen ? "frozen" : "building",
        poolVisible: true,
        ownReady: frozen,
        ownStarted: true,
        selectedDrafts: frozen
          ? [{ side, draftId: "private-draft", draftVersion: 1 }]
          : [],
      },
    };
  }
  function renderEditor(view: SealedSessionView, mode: "list" | "table") {
    return renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <SealedDeckEditor
          initial={view}
          workspaceState={{
            mode,
            selectedId: "private-draft",
            filters: initialDeckLibraryFilters(),
          }}
          onCopyToPersonal={vi.fn()}
          csrf="synthetic"
          playableCards={[ownCard, runnerCard, foreignCard]}
          cardDetailsById={{ 404: ownCard, 7: runnerCard, 405: foreignCard }}
          catalogStatus="ready"
          onRetryCatalog={vi.fn()}
        />
      </IntlProvider>,
    );
  }
  it.each(["list", "table"] as const)(
    "shows exactly one registration with local runner and corp deficits in %s",
    (mode) => {
      const runner = renderEditor(sample("runner", 1, 45), mode);
      expect(runner).toMatch(
        /data-testid="sealed-controls-toggle"[^>]*aria-expanded="false"/,
      );
      expect(runner).toMatch(/class="sealedControlBody"[^>]*hidden=""/);
      expect(runner.match(/data-testid="sealed-register"/g)).toHaveLength(1);
      expect(runner).toMatch(
        /<button(?=[^>]*data-testid="sealed-register")(?=[^>]*disabled="")[^>]*>/,
      );
      expect(runner).toContain("44 more cards required.");
      const corp = renderEditor(sample("corp", 1, 45), mode);
      expect(corp.match(/data-testid="sealed-register"/g)).toHaveLength(1);
      expect(corp).toContain("44 more cards required.");
      expect(corp).toContain("16 more agenda points required.");
    },
  );
  it.each(["list", "table"] as const)(
    "keeps valid saved drafts registerable but rejects own pool overage and frozen deck mutation in %s",
    (mode) => {
      const valid = renderEditor(sample("runner", 45, 45), mode);
      const button = valid.match(
        /<button[^>]*data-testid="sealed-register"[^>]*>/,
      )?.[0];
      expect(button).toBeTruthy();
      expect(valid).toContain(en.Sealed.toRegistration);
      expect(button).not.toContain('disabled=""');
      const over = renderEditor(sample("runner", 46, 45), mode);
      expect(over).toMatch(
        /<button(?=[^>]*data-testid="sealed-register")(?=[^>]*disabled="")[^>]*>/,
      );
      expect(over).toContain(en.Sealed.poolExceeded);
      const frozen = renderEditor(sample("runner", 45, 45, true), mode);
      expect(frozen).toMatch(
        /<button(?=[^>]*data-testid="sealed-register")(?=[^>]*disabled="")[^>]*>/,
      );
      expect(frozen.match(/Registered: Private deck, version 1/g)).toHaveLength(1);
      expect(frozen).not.toContain("Selected deadline draft");
      expect(frozen).not.toContain('class="matchStartSection sealedMatchSection"');
      expect(frozen).toMatch(
        /data-testid="sealed-controls-toggle"[^>]*aria-expanded="true"/,
      );
      expect(frozen).not.toMatch(/class="sealedControlBody"[^>]*hidden/);
      expect(frozen).not.toContain(en.Sealed.buildStatus.frozen);
      expect(frozen).not.toContain(en.Sealed.unregisterDeck);
      expect(frozen).not.toContain("ForeignAgendaShouldNotRender");
    },
  );
});

it("keeps long table piles and library in a separate scrollable editor, outside the folded or expanded Sealed controls", () => {
  const record = pool.drafts[0]!;
  const deck: EditableDeck = {
    ...record.deck,
    cards: [{ cardId: 404, quantity: 19 }],
    tableLayout: {
      schemaVersion: "deck-table-layout-v0.1",
      showPileNames: true,
      piles: [
        {
          id: "long",
          name: "Long pile",
          order: 0,
          sortMode: "free",
          entries: [{ cardId: 404, quantity: 13, order: 0 }],
        },
        {
          id: "second",
          name: "Second pile",
          order: 1,
          sortMode: "free",
          entries: [{ cardId: 404, quantity: 6, order: 0 }],
        },
      ],
    },
  };
  type Node = DefaultTreeAdapterTypes.Node;
  type Element = DefaultTreeAdapterTypes.Element;
  const attribute = (element: Element, name: string) =>
    element.attrs.find((attribute) => attribute.name === name)?.value;
  function byClass(node: Node, name: string): Element[] {
    const found =
      "attrs" in node && attribute(node, "class")?.split(/\s+/).includes(name)
        ? [node]
        : [];
    return "childNodes" in node
      ? [...found, ...node.childNodes.flatMap((child) => byClass(child, name))]
      : found;
  }
  const render = (node: React.ReactNode) =>
    parseFragment(
      renderToStaticMarkup(
        <IntlProvider locale="en" messages={en} timeZone="UTC">
          {node}
        </IntlProvider>,
      ),
    );
  function verifyTable(panel: Element) {
    const grid = byClass(panel, "deckBuilderGridTableMode")[0]!;
    const column = byClass(grid, "deckListColumn")[0]!;
    const library = byClass(grid, "deckTableLibraryPanel")[0]!;
    expect(column.parentNode).toBe(grid);
    expect(library.parentNode).toBe(grid);
    const board = byClass(column, "deckTableBoardPanel")[0]!;
    expect(
      byClass(board, "deckTablePile").map((pile) =>
        attribute(pile, "aria-label"),
      ),
    ).toEqual(["Long pile with 13 cards", "Second pile with 6 cards"]);
    expect(byClass(board, "deckTableCard")).toHaveLength(19);
    expect(byClass(board, "deckTablePileMoveHandle")).toHaveLength(2);
    expect(byClass(board, "deckTablePileInsertButton")).toHaveLength(2);
    expect(byClass(library, "deckLibraryList")).toHaveLength(1);
  }
  for (const frozen of [false, true]) {
    const initial: SealedSessionView = {
      ...pool,
      possession: [{ cardId: 404, quantity: 20 }],
      drafts: [{ ...record, deck }],
      status: frozen ? "registered" : "building",
      registrations: frozen
        ? [
            {
              side: "corp",
              draftId: record.draftId,
              draftVersion: record.version,
            },
          ]
        : [],
    };
    const doc = render(
      <SealedDeckEditor
        initial={initial}
        workspaceState={{
          mode: "table",
          selectedId: record.draftId,
          filters: initialDeckLibraryFilters(),
        }}
        onCopyToPersonal={vi.fn()}
        csrf="synthetic"
        playableCards={[ownCard]}
        cardDetailsById={{ 404: ownCard }}
        catalogStatus="ready"
        onRetryCatalog={vi.fn()}
      />,
    );
    const workspace = byClass(doc, "sealedEditorWorkspace")[0]!;
    const bar = byClass(workspace, "sealedStatusBar")[0]!;
    const body = byClass(workspace, "sealedControlBody")[0]!;
    const panel = byClass(workspace, "sealedDeckPanel")[0]!;
    expect(bar.parentNode).toBe(workspace);
    expect(body.parentNode).toBe(workspace);
    expect(panel.parentNode).toBe(workspace);
    expect(attribute(bar, "data-collapsed")).toBe(frozen ? "false" : "true");
    expect(attribute(body, "hidden")).toBe(frozen ? undefined : "");
    expect(byClass(body, "deckBuilderGridTableMode")).toHaveLength(0);
    verifyTable(panel);
  }
  const noop = () => undefined;
  const personal = render(
    <DeckEditorPanel
      mode="table"
      onModeChange={noop}
      filters={initialDeckLibraryFilters()}
      onFiltersChange={noop}
      localDecks={[deck]}
      selectedDeck={deck}
      selectedDeckDirty={false}
      storagePath=""
      validation={null}
      validatedSnapshot={null}
      playableCards={[ownCard]}
      cardDetailsById={{ 404: ownCard }}
      catalogStatus="ready"
      onRetryCatalog={noop}
      importText=""
      exportText=""
      onCreateEmpty={noop}
      onSelectDeck={noop}
      onUpdateDeck={noop}
      onSave={noop}
      onUpdateQuantity={noop}
      onDuplicate={noop}
      onDelete={noop}
      onValidate={noop}
      onUseForMatch={noop}
      onExport={noop}
      onImportText={noop}
      onImport={noop}
    />,
  );
  expect(byClass(personal, "sealedEditorWorkspace")).toHaveLength(0);
  expect(byClass(personal, "sealedDeckPanel")).toHaveLength(0);
  verifyTable(byClass(personal, "deckPanel")[0]!);
});
