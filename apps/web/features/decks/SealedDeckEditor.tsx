"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import {
  exportDeck,
  importDeck,
  type SealedSessionView,
  type SealedDraftInput,
} from "@netgrid/decks";
import { SavedEncounterDeadline } from "../match-session/MatchInterruptionNotice";
import { SealedPlayControls } from "../match-start/SealedPlayControls";
import type { CorpAiVariant, CardDefinitionId, Side } from "@netgrid/shared";
import { DeckEditorPanel } from "./DeckEditorPanel";
import { initialDeckLibraryFilters } from "./deck-library-filters";
import {
  deckFingerprint,
  type DeckEditorMode,
  type EditableDeck,
} from "./deck-table-model";
import type {
  CatalogDeckCard,
  CatalogLoadStatus,
} from "../catalog/catalog-types";
import { AccountClientError } from "../account/account-client";
import {
  createSealedDraft,
  deleteSealedDraft,
  loadSealed,
  registerSealedDraft,
  saveSealedDraft,
} from "../match-start/sealed-client";
import {
  deckFitsSealedPool,
  sealedCardOrigins,
  sealedDraftInput,
  sealedEditorDeck,
} from "../match-start/sealed-ui-model";

export function SealedDeckEditor({
  initial,
  csrf,
  playableCards,
  cardDetailsById,
  catalogStatus,
  onRetryCatalog,
  onReturn,
  onCopyToPersonal,
  onSessionChange,
  onDirtyChange,
  play,
}: {
  initial: SealedSessionView;
  csrf: string;
  playableCards: CatalogDeckCard[];
  cardDetailsById: Record<string, CatalogDeckCard>;
  catalogStatus: CatalogLoadStatus;
  onRetryCatalog(): void;
  onReturn(): void;
  onCopyToPersonal:
    | ((deck: EditableDeck) => Promise<EditableDeck | null>)
    | undefined;
  onSessionChange?(session: SealedSessionView): void;
  onDirtyChange?(dirty: boolean): void;
  play?: {
    initialCorpBot: CorpAiVariant;
    blocked: boolean;
    busy: boolean;
    onStart(view: SealedSessionView, variant: CorpAiVariant): void;
  };
}) {
  const t = useTranslations("Sealed");
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState<DeckEditorMode>("list");
  const [filters, setFilters] = useState(initialDeckLibraryFilters);
  const [selectedId, setSelectedId] = useState(
    initial.drafts[0]?.draftId ?? "",
  );
  const [edited, setEdited] = useState<EditableDeck>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<
    | "startRegistrationInvalid"
    | "requestFailed"
    | "poolExceeded"
    | "draftUnsaved"
    | "draftSaved"
    | "registered"
    | "copied"
    | "invalidImport"
    | "invalidDeck"
    | "registrationLocked"
    | "versionConflict"
  >();
  const [text, setText] = useState("");
  const [exportText, setExportText] = useState("");
  const pending = useRef(false);
  const origins = useMemo(() => sealedCardOrigins(view), [view]);
  const ownCards = useMemo(
    () =>
      playableCards.filter(
        (card) => (origins[card.catalogCardId]?.quantity ?? 0) > 0,
      ),
    [playableCards, origins],
  );
  const ownDetails = useMemo(
    () =>
      Object.fromEntries(
        ownCards.map((card) => [
          card.catalogCardId,
          cardDetailsById[card.catalogCardId] ?? card,
        ]),
      ),
    [ownCards, cardDetailsById],
  );
  const selectedRecord = view.drafts.find(
    (record) => record.draftId === selectedId,
  );
  const selectedSaved = selectedRecord
    ? sealedEditorDeck(selectedRecord.deck)
    : null;
  const selected = edited ?? selectedSaved;
  const dirty = Boolean(
    edited &&
    (!selectedRecord ||
      deckFingerprint(edited) !==
        deckFingerprint(sealedEditorDeck(selectedRecord.deck))),
  );
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  const fit = (deck: Pick<EditableDeck, "cards" | "side">) =>
    deckFitsSealedPool(deck, origins, view.requiredSides, ownDetails);
  const registered =
    selectedRecord &&
    view.registrations.some((reg) => reg.side === selectedRecord.deck.side);
  function updateDeck(deck: EditableDeck) {
    if (busy) return;
    if (!fit(deck)) {
      setNotice("poolExceeded");
      return;
    }
    setEdited(deck);
    setNotice(undefined);
    setExportText("");
  }
  function updateQuantity(cardId: CardDefinitionId, quantity: number) {
    if (!selected || !Number.isSafeInteger(quantity)) return;
    const { tableLayout: _layout, ...deck } = selected;
    updateDeck({
      ...deck,
      cards: [
        ...deck.cards.filter((card) => card.cardId !== cardId),
        ...(quantity > 0 ? [{ cardId, quantity }] : []),
      ],
    });
  }
  function selectDraft(id: string) {
    if (busy || (dirty && id !== selectedId)) {
      if (dirty) setNotice("draftUnsaved");
      return;
    }
    setSelectedId(id);
    setEdited(undefined);
    setNotice(undefined);
    setExportText("");
  }
  async function mutate(
    action: () => Promise<{ session: SealedSessionView }>,
    after?: (session: SealedSessionView) => void,
    success?: typeof notice,
  ) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      const result = await action();
      setView(result.session);
      onSessionChange?.(result.session);
      setEdited(undefined);
      after?.(result.session);
      setNotice(success);
    } catch (error) {
      if (
        error instanceof AccountClientError &&
        error.code === "sealed_registration_invalid"
      ) {
        setNotice("startRegistrationInvalid");
        return;
      }
      setNotice(
        error instanceof AccountClientError &&
          error.code === "sealed_deck_invalid"
          ? "invalidDeck"
          : error instanceof AccountClientError &&
              error.code === "sealed_registration_locked"
            ? "registrationLocked"
            : error instanceof AccountClientError &&
                error.code === "sealed_version_conflict"
              ? "versionConflict"
              : "requestFailed",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function newDraft(input: SealedDraftInput) {
    if (!fit(input)) {
      setNotice("poolExceeded");
      return;
    }
    const prior = new Set(view.drafts.map((record) => record.draftId));
    void mutate(
      () => createSealedDraft(view.sessionId, input, csrf),
      (session) => {
        setSelectedId(
          session.drafts.find((record) => !prior.has(record.draftId))
            ?.draftId ?? "",
        );
        setFilters((previous) => ({ ...previous, deckSide: input.side }));
      },
      "draftSaved",
    );
  }
  function save() {
    if (!selected || !selectedRecord) return;
    if (!fit(selected)) {
      setNotice("poolExceeded");
      return;
    }
    void mutate(
      () =>
        saveSealedDraft(
          view.sessionId,
          selectedRecord.draftId,
          sealedDraftInput(selected),
          selectedRecord.version,
          csrf,
        ),
      undefined,
      "draftSaved",
    );
  }
  function register() {
    if (!selectedRecord || dirty) {
      setNotice("draftUnsaved");
      return;
    }
    void mutate(
      () =>
        registerSealedDraft(
          view.sessionId,
          selectedRecord.draftId,
          selectedRecord.version,
          csrf,
        ),
      undefined,
      "registered",
    );
  }
  function copyToPersonal() {
    if (!onCopyToPersonal || !selected || busy || pending.current || dirty)
      return;
    pending.current = true;
    setBusy(true);
    setNotice(undefined);
    void onCopyToPersonal(selected)
      .then((saved) => {
        if (saved) setNotice("copied");
      })
      .catch(() => setNotice("requestFailed"))
      .finally(() => {
        pending.current = false;
        setBusy(false);
      });
  }
  const leave = () => {
    if (dirty) {
      setNotice("draftUnsaved");
      return;
    }
    onReturn();
  };
  if (view.matchId)
    return (
      <section aria-label={t("privatePool")}>
        <h2>{t("privatePool")}</h2>
        <p role="status">{t("startAlreadyCreated")}</p>
        <button type="button" className="button" onClick={onReturn}>
          {t("returnToPreparation")}
        </button>
      </section>
    );
  return (
    <section aria-label={t("privatePool")}>
      <header className="matchStartSection">
        <h2>{t("privatePool")}</h2>
        <p>{t("initialSideLabel", { side: t(view.initialSide) })}</p>
        {view.expiresAt ? (
          <p>
            <SavedEncounterDeadline
              expiresAt={view.expiresAt}
              serverTime={view.serverTime}
            />
          </p>
        ) : null}
        {view.pvp ? (
          <p role="status">
            {t(view.opponentReady ? "peerReady" : "peerBuilding")}
          </p>
        ) : null}
        <p>
          {t("poolTotals", {
            runner: view.diagnostics.runnerCards,
            corp: view.diagnostics.corpCards,
            points: view.diagnostics.agendaPoints,
          })}
        </p>
        <p>
          {t("reviewedBreakers", {
            wall: view.diagnostics.reviewedBreakerCopies.wall,
            gate: view.diagnostics.reviewedBreakerCopies["code-gate"],
            sentry: view.diagnostics.reviewedBreakerCopies.sentry,
          })}
        </p>
        <p>
          {t("registeredSides", {
            count: view.registrations.length,
            total: view.requiredSides.length,
          })}
        </p>
        {view.requiredSides.map((side) => (
          <p key={side}>
            {t(side)}:{" "}
            {view.registrations.some((reg) => reg.side === side)
              ? t("registered")
              : t("building")}
          </p>
        ))}
        {view.diagnostics.missingRequiredDeck ? (
          <p role="alert">{t("missingDeck")}</p>
        ) : null}
        <p className="meta">{t("privateDraftHelp")}</p>
        {notice ? (
          <p
            role={
              notice === "startRegistrationInvalid" ||
              notice === "requestFailed" ||
              notice === "poolExceeded" ||
              notice === "draftUnsaved" ||
              notice === "invalidImport" ||
              notice === "invalidDeck" ||
              notice === "registrationLocked" ||
              notice === "versionConflict"
                ? "alert"
                : "status"
            }
          >
            {t(notice)}
          </p>
        ) : null}
        <div className="deckActions">
          <button
            type="button"
            className="button"
            onClick={leave}
            disabled={busy}
          >
            {t("returnToPreparation")}
          </button>
          <button
            type="button"
            className="button"
            disabled={busy || dirty}
            onClick={() => void mutate(() => loadSealed(view.sessionId))}
          >
            {t("refresh")}
          </button>
          <button
            type="button"
            className="button"
            disabled={!onCopyToPersonal || busy || !selected || dirty}
            onClick={copyToPersonal}
          >
            {t("copyToPersonal")}
          </button>
          <button
            type="button"
            className="button primary"
            disabled={busy || !selectedRecord || dirty || Boolean(registered)}
            onClick={register}
            data-testid="sealed-register"
          >
            {t("registerDeck")}
          </button>
          {dirty ? (
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                setEdited(undefined);
                setNotice(undefined);
              }}
            >
              {t("discardChanges")}
            </button>
          ) : null}
        </div>
        {play ? (
          <SealedPlayControls
            view={view}
            initialCorpBot={play.initialCorpBot}
            blocked={play.blocked || dirty}
            busy={busy || play.busy}
            onStart={(variant) => play.onStart(view, variant)}
          />
        ) : null}
      </header>
      <DeckEditorPanel
        mode={mode}
        onModeChange={setMode}
        filters={filters}
        onFiltersChange={setFilters}
        localDecks={view.drafts.map((record) =>
          record.draftId === selectedId && edited
            ? edited
            : sealedEditorDeck(record.deck),
        )}
        selectedDeck={selected}
        selectedDeckDirty={dirty}
        storagePath={t("privatePool")}
        validation={null}
        validatedSnapshot={null}
        playableCards={
          selected
            ? ownCards.filter((card) => card.side === selected.side)
            : ownCards
        }
        cardDetailsById={ownDetails}
        catalogStatus={catalogStatus}
        onRetryCatalog={onRetryCatalog}
        importText={text}
        exportText={exportText}
        onCreateEmpty={(side) => {
          if (dirty) {
            setNotice("draftUnsaved");
            return;
          }
          newDraft({ name: t(side), side, cards: [] });
        }}
        onSelectDeck={selectDraft}
        onUpdateDeck={updateDeck}
        onSave={save}
        onUpdateQuantity={updateQuantity}
        onDuplicate={() => {
          if (selected)
            newDraft({
              ...sealedDraftInput(selected),
              name: t("copyName", { name: selected.name }),
            });
        }}
        onDelete={() => {
          if (selectedRecord && !dirty)
            void mutate(
              () =>
                deleteSealedDraft(view.sessionId, selectedRecord.draftId, csrf),
              (session) => setSelectedId(session.drafts[0]?.draftId ?? ""),
            );
        }}
        onValidate={register}
        onUseForMatch={register}
        onExport={() => selected && setExportText(exportDeck(selected))}
        onImportText={setText}
        onImport={() => {
          if (dirty) {
            setNotice("draftUnsaved");
            return;
          }
          const parsed = importDeck(text);
          if (!parsed.ok) {
            setNotice("invalidImport");
            return;
          }
          newDraft(sealedDraftInput(parsed.deck));
        }}
        saveBusy={busy}
        libraryReady={!busy && catalogStatus === "ready"}
        useForMatchLabel={t("registerDeck")}
        sealedContext={{
          requiredSides: view.requiredSides,
          origins,
          registerDisabled: busy || dirty || Boolean(registered),
          deleteDisabled:
            busy ||
            dirty ||
            view.registrations.some((reg) => reg.draftId === selectedId),
        }}
      />
    </section>
  );
}
