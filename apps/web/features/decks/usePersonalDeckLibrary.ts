"use client";
import { deckIconFor } from "@netgrid/shared";
import { type RulesFormatId } from "@netgrid/shared";

import { importDeck } from "@netgrid/decks";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";

import type { ApiMatchCardPool, Side } from "@netgrid/shared";

import { runtimeRandomId } from "../../lib/runtime-id";
import { DECK_EDITOR_SELECTION_STORAGE_KEY } from "../../lib/storage-keys";

import {
  AccountDeckWriteError,
  createAccountDeckWrites,
} from "../decks/account-deck-writes";
import type {
  DeckLibraryResponse,
  DeckTemplate,
} from "../decks/deck-api-types";
import { visibleGuestDecks } from "../decks/deck-library-visibility";
import {
  DEFAULT_DECK_CARD_POOL_SNAPSHOT_ID,
  DEFAULT_IDENTITY_BY_SIDE,
  deckProfileForMatchCardPool,
} from "../decks/deck-match-filters";
import {
  deckFingerprint,
  normalizeDeckTablePileSortMode,
  type EditableDeck,
} from "../decks/deck-table-model";

import {
  loadAccountDecks,
  type StandardDeck,
} from "../account/account-deck-client";
import { useAccountSession } from "../account/useAccountSession";

type PersonalDeckLibraryOptions = {
  accountSession: ReturnType<typeof useAccountSession>;
  matchCardPool: ApiMatchCardPool;
  rulesFormatId: RulesFormatId;
  deckTemplates: DeckTemplate[];
  setNotice: (message: string) => void;
  onLoadedDecks: (decks: EditableDeck[]) => void;
  onSelectDeck: (deck: EditableDeck) => void;
  onDraftChanged: () => void;
};

/** Owns editable drafts and their saved basis for the current account session. */
export function usePersonalDeckLibrary({
  accountSession,
  matchCardPool,
  rulesFormatId,
  deckTemplates,
  setNotice,
  onLoadedDecks,
  onSelectDeck,
  onDraftChanged,
}: PersonalDeckLibraryOptions) {
  const noticeT = useTranslations("Notices");
  const editorT = useTranslations("Decks.editor");
  const callbacks = useRef({ onLoadedDecks, onSelectDeck, onDraftChanged });
  callbacks.current = { onLoadedDecks, onSelectDeck, onDraftChanged };
  const deckLibraryContextRef = useRef({
    accountId: accountSession.account?.accountId,
    sessionId: accountSession.session?.sessionId,
  });
  if (
    deckLibraryContextRef.current.accountId !==
      accountSession.account?.accountId ||
    deckLibraryContextRef.current.sessionId !==
      accountSession.session?.sessionId
  ) {
    deckLibraryContextRef.current = {
      accountId: accountSession.account?.accountId,
      sessionId: accountSession.session?.sessionId,
    };
  }
  const deckLibraryContext = deckLibraryContextRef.current;
  const accountDeckCsrfTokenRef = useRef(accountSession.csrfToken);
  accountDeckCsrfTokenRef.current = accountSession.csrfToken;

  const [localDecks, setLocalDecks] = useState<EditableDeck[]>([]);
  const [localDecksLoaded, setLocalDecksLoaded] = useState(false);
  const [localDecksLoadError, setLocalDecksLoadError] = useState(false);
  const deckLibraryWrites = useRef<Promise<void>>(Promise.resolve());

  const [accountDeckWriteStatus, setAccountDeckWriteStatus] = useState<{
    context: typeof deckLibraryContext;
    busy: boolean;
  } | null>(null);
  const [savedDeckFingerprints, setSavedDeckFingerprints] = useState<
    Record<string, string>
  >({});
  const accountDeckWritesRef = useRef<{
    context: typeof deckLibraryContext;
    writes: ReturnType<typeof createAccountDeckWrites>;
  } | null>(null);
  if (accountDeckWritesRef.current?.context !== deckLibraryContext) {
    accountDeckWritesRef.current = {
      context: deckLibraryContext,
      writes: createAccountDeckWrites({
        isCurrent: () =>
          Boolean(deckLibraryContext.accountId) &&
          deckLibraryContextRef.current === deckLibraryContext,
        csrfToken: () => accountDeckCsrfTokenRef.current,
        updateDrafts: setLocalDecks,
        updateFingerprints: setSavedDeckFingerprints,
        onBusy: (busy) =>
          setAccountDeckWriteStatus({ context: deckLibraryContext, busy }),
      }),
    };
  }
  const accountDeckWrites = accountDeckWritesRef.current.writes;
  const accountDeckBusy =
    accountDeckWriteStatus?.context === deckLibraryContext &&
    accountDeckWriteStatus.busy;
  const [deckLibraryStoragePath, setDeckLibraryStoragePath] = useState("");
  const [selectedLocalDeckId, setSelectedLocalDeckId] = useState<string | null>(
    null,
  );
  const selectionLoadedContext = useRef<typeof deckLibraryContext | null>(null);
  const selectionStorageKey = `${DECK_EDITOR_SELECTION_STORAGE_KEY}:${
    deckLibraryContext.accountId
      ? `account:${deckLibraryContext.accountId}`
      : "guest"
  }`;
  const [deckImportText, setDeckImportText] = useState("");
  const [deckExportText, setDeckExportText] = useState("");
  const selectedLocalDeck =
    localDecks.find((deck) => deck.deckId === selectedLocalDeckId) ?? null;
  const selectedDeck = selectedLocalDeck;
  const selectedDeckDirty = selectedLocalDeck
    ? savedDeckFingerprints[selectedLocalDeck.deckId] !==
      deckFingerprint(selectedLocalDeck)
    : false;
  useEffect(() => {
    if (accountSession.status === "loading") return;
    let cancelled = false;
    selectionLoadedContext.current = null;
    setLocalDecksLoaded(false);
    setLocalDecksLoadError(false);
    async function loadDeckLibrary() {
      if (accountSession.account) {
        try {
          const data = await loadAccountDecks();
          if (cancelled || !accountDeckWrites.isCurrent()) return;
          accountDeckWrites.loadRecords(data.decks);
          setDeckLibraryStoragePath(noticeT("personalStorage"));
          applyLoadedDecks(data.decks.map((record) => record.deck));
        } catch (error) {
          if (!cancelled && accountDeckWrites.isCurrent()) {
            setLocalDecks([]);
            setLocalDecksLoadError(true);
            setNotice(noticeT("personalDecksLoadFailed"));
          }
        } finally {
          if (!cancelled && accountDeckWrites.isCurrent())
            setLocalDecksLoaded(true);
        }
        return;
      }
      try {
        const response = await fetch("/api/decks/library", {
          cache: "no-store",
        });
        const data = (await response.json()) as DeckLibraryResponse;
        if (!response.ok || data.error)
          throw new Error(data.error?.message ?? "deck_library_load_failed");
        const decks = data.decks ?? [];
        if (cancelled || deckLibraryContextRef.current !== deckLibraryContext)
          return;
        setDeckLibraryStoragePath(data.storagePath ?? "");
        applyLoadedDecks(visibleGuestDecks(decks));
      } catch (error) {
        if (
          !cancelled &&
          deckLibraryContextRef.current === deckLibraryContext
        ) {
          applyLoadedDecks([]);
          setLocalDecksLoadError(true);
          setNotice(noticeT("fileDeckLibraryUnavailable"));
        }
      } finally {
        if (!cancelled && deckLibraryContextRef.current === deckLibraryContext)
          setLocalDecksLoaded(true);
      }
    }
    void loadDeckLibrary();
    return () => {
      cancelled = true;
    };
  }, [accountSession.status, accountDeckWrites]);

  useEffect(() => {
    if (
      accountSession.status === "loading" ||
      selectionLoadedContext.current !== deckLibraryContext ||
      !localDecksLoaded ||
      localDecksLoadError
    )
      return;
    // An empty value is an explicit choice, distinct from a first visit.
    window.localStorage.setItem(selectionStorageKey, selectedLocalDeckId ?? "");
  }, [
    accountSession.status,
    deckLibraryContext,
    localDecksLoaded,
    localDecksLoadError,
    selectedLocalDeckId,
    selectionStorageKey,
  ]);

  const copyStandardToAccount = async (
    standard: StandardDeck,
    name: string,
    draft?: EditableDeck,
  ): Promise<boolean> => {
    if (!accountSession.account) return false;
    const now = new Date().toISOString();
    const copy: EditableDeck = {
      deckId: `local_${standard.side}_${runtimeRandomId().slice(0, 8)}`,
      iconId: deckIconFor(runtimeRandomId()),
      deckVersion: "0.6.0-local",
      name,
      side: standard.side,
      identityCardId: standard.identityCardId,
      cardPoolSnapshotId: standard.cardPoolSnapshotId,
      ...(standard.cardPoolVersion
        ? { cardPoolVersion: standard.cardPoolVersion }
        : {}),
      formatProfileId: standard.formatProfileId,
      ...(standard.formatProfileVersion
        ? { formatProfileVersion: standard.formatProfileVersion }
        : {}),
      validationStatus: "needs_revalidation",
      cards: standard.cards,
      ...(draft?.tableLayout ? { tableLayout: draft.tableLayout } : {}),
      createdAt: now,
      updatedAt: now,
    };
    try {
      return await createPersonalDeck(copy, noticeT("standardCopied"));
    } catch {
      if (accountDeckWrites.isCurrent())
        setNotice(noticeT("standardCopyFailed"));
      return false;
    }
  };

  const createEmptyDeck = (side: Side) => {
    const now = new Date().toISOString();
    const templateIdentity = deckTemplates.find(
      (candidate) => candidate.side === side,
    )?.identityCardId;
    const deckProfile = deckProfileForMatchCardPool(
      matchCardPool,
      rulesFormatId,
    );
    const deck: EditableDeck = {
      deckId: `local_${side}_${runtimeRandomId().slice(0, 8)}`,
      iconId: deckIconFor(runtimeRandomId()),
      deckVersion: "0.6.0-local",
      name: noticeT(
        side === "runner" ? "newRunnerDeckName" : "newCorpDeckName",
      ),
      side,
      identityCardId: templateIdentity ?? DEFAULT_IDENTITY_BY_SIDE[side],
      cardPoolSnapshotId: DEFAULT_DECK_CARD_POOL_SNAPSHOT_ID,
      cardPoolVersion: deckProfile.cardPoolVersion,
      formatProfileId: deckProfile.formatProfileId,
      formatProfileVersion: deckProfile.formatProfileVersion,
      validationStatus: "needs_revalidation",
      cards: [],
      createdAt: now,
      updatedAt: now,
    };
    if (accountSession.account) {
      void createPersonalDeck(deck, noticeT("personalDeckCreated")).catch(
        () => {
          if (accountDeckWrites.isCurrent())
            setNotice(noticeT("deckCreateFailed"));
        },
      );
      callbacks.current.onDraftChanged();
      return;
    }
    setLocalDecks((current) => [...current, deck]);
    commitDeckLibrary({ deck }, noticeT("newDeckSaved"));
    setSelectedLocalDeckId(deck.deckId);
    callbacks.current.onSelectDeck(deck);
    callbacks.current.onDraftChanged();
  };

  const updateSelectedDeck = (nextDeck: EditableDeck) => {
    setLocalDecks((current) =>
      current.map((deck) =>
        deck.deckId === nextDeck.deckId
          ? { ...nextDeck, updatedAt: new Date().toISOString() }
          : deck,
      ),
    );
    callbacks.current.onDraftChanged();
  };

  const saveSelectedDeck = () => {
    if (!selectedDeck) return;
    if (accountSession.account) {
      void saveAccountDeck(selectedDeck, noticeT("personalDeckSaved"));
      return;
    }
    commitDeckLibrary({ deck: selectedDeck }, noticeT("deckSaved"));
  };

  const updateDeckCardQuantity = (
    cardId: import("@netgrid/shared").CardDefinitionId,
    quantity: number,
  ) => {
    if (!selectedDeck) return;
    const nextQuantity = Math.max(0, Math.floor(quantity));
    const existing = selectedDeck.cards.some(
      (entry) => entry.cardId === cardId,
    );
    updateSelectedDeck({
      ...selectedDeck,
      cards: (existing
        ? selectedDeck.cards.map((entry) =>
            entry.cardId === cardId
              ? { ...entry, quantity: nextQuantity }
              : entry,
          )
        : [...selectedDeck.cards, { cardId, quantity: nextQuantity }]
      ).filter((entry) => entry.quantity > 0),
    });
  };

  const duplicateSelectedDeck = () => {
    if (!selectedLocalDeck) return;
    const now = new Date().toISOString();
    const copy = {
      ...selectedLocalDeck,
      deckId: `local_${selectedLocalDeck.side}_copy_${runtimeRandomId().slice(0, 8)}`,
      iconId: deckIconFor(runtimeRandomId()),
      name: editorT("copySuggestion", { name: selectedLocalDeck.name }),
      createdAt: now,
      updatedAt: now,
    };
    if (accountSession.account) {
      void createPersonalDeck(copy, noticeT("personalCopySaved")).catch(() => {
        if (accountDeckWrites.isCurrent()) setNotice(noticeT("deckCopyFailed"));
      });
      callbacks.current.onDraftChanged();
      return;
    }
    setLocalDecks((current) => [...current, copy]);
    commitDeckLibrary({ deck: copy }, noticeT("deckCopySaved"));
    setSelectedLocalDeckId(copy.deckId);
    callbacks.current.onSelectDeck(copy);
    callbacks.current.onDraftChanged();
  };

  const deleteSelectedDeck = () => {
    if (!selectedLocalDeck) return;
    if (accountSession.account) {
      void accountDeckWrites
        .remove(selectedLocalDeck.deckId)
        .then((deckId) => {
          if (!deckId || !accountDeckWrites.isCurrent()) return;
          setSelectedLocalDeckId((current) =>
            current === deckId
              ? (localDecks.find((deck) => deck.deckId !== deckId)?.deckId ??
                null)
              : current,
          );
          setNotice(noticeT("personalDeckDeleted"));
        })
        .catch(() => {
          if (accountDeckWrites.isCurrent())
            setNotice(noticeT("deckDeleteFailed"));
        });
      callbacks.current.onDraftChanged();
      return;
    }
    commitDeckLibrary(
      { deckId: selectedLocalDeck.deckId },
      noticeT("deckDeleted"),
    );
    callbacks.current.onDraftChanged();
  };

  const exportSelectedDeck = () => {
    if (!selectedDeck) return;
    setDeckExportText(
      `${JSON.stringify({ schemaVersion: "editable-deck-v0.6", deck: selectedDeck }, null, 2)}\n`,
    );
  };

  const importLocalDeck = () => {
    const result = importDeck(deckImportText);
    if (!result.ok) {
      setNotice(noticeT("deckImportUnreadable"));
      return;
    }
    const { tableLayout, ...draft } = result.deck;
    const imported: EditableDeck = {
      ...draft,
      iconId: draft.iconId ?? deckIconFor(draft.deckId),
      ...(tableLayout
        ? {
            tableLayout: {
              ...tableLayout,
              piles: tableLayout.piles.map((pile) => ({
                ...pile,
                sortMode: normalizeDeckTablePileSortMode(pile.sortMode),
              })),
            },
          }
        : {}),
    };
    if (accountSession.account) {
      void createPersonalDeck(imported, noticeT("serverDeckImported")).catch(
        () => {
          if (accountDeckWrites.isCurrent())
            setNotice(noticeT("deckImportSaveFailed"));
        },
      );
      callbacks.current.onDraftChanged();
      return;
    }
    setLocalDecks((current) => [
      ...current.filter((deck) => deck.deckId !== imported.deckId),
      imported,
    ]);
    commitDeckLibrary({ deck: imported }, noticeT("deckImported"));
    setSelectedLocalDeckId(imported.deckId);
    callbacks.current.onSelectDeck(imported);
    callbacks.current.onDraftChanged();
  };

  async function createPersonalDeck(
    deck: EditableDeck,
    successNotice: string,
  ): Promise<boolean> {
    const saved = await accountDeckWrites.create(deck);
    if (!saved || !accountDeckWrites.isCurrent()) return false;
    setSelectedLocalDeckId(saved.deckId);
    callbacks.current.onSelectDeck(saved);
    callbacks.current.onDraftChanged();
    setNotice(successNotice);
    return true;
  }

  async function saveAccountDeck(
    deck: EditableDeck,
    successNotice?: string,
  ): Promise<void> {
    try {
      const saved = await accountDeckWrites.save(deck);
      if (!saved || !accountDeckWrites.isCurrent()) return;
      if (successNotice) setNotice(successNotice);
    } catch (error) {
      if (!accountDeckWrites.isCurrent()) return;
      setNotice(
        noticeT(
          error instanceof AccountDeckWriteError &&
            error.code === "deck_not_found"
            ? "personalDeckNotFound"
            : "personalDeckSaveFailed",
        ),
      );
    }
  }

  function commitDeckLibrary(
    change: { deck: EditableDeck } | { deckId: string },
    successNotice: string,
  ): void {
    deckLibraryWrites.current = deckLibraryWrites.current.then(async () => {
      if (deckLibraryContextRef.current !== deckLibraryContext) return;
      try {
        const response = await fetch("/api/decks/library", {
          method: "deck" in change ? "PUT" : "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(change),
        });
        if (!response.ok) throw new Error("deck_library_mutation_failed");
        const result = (await response.json()) as {
          storagePath: string;
          deck?: EditableDeck;
          deckId?: string;
        };
        if (deckLibraryContextRef.current !== deckLibraryContext) return;
        if ("deck" in change) {
          const saved = result.deck;
          if (saved?.deckId !== change.deck.deckId)
            throw new Error("deck_library_save_response_invalid");
          const submittedFingerprint = deckFingerprint(change.deck);
          setLocalDecks((current) =>
            current.map((deck) =>
              deck.deckId === saved.deckId &&
              deckFingerprint(deck) === submittedFingerprint
                ? saved
                : deck,
            ),
          );
          setSavedDeckFingerprints((current) => ({
            ...current,
            [saved.deckId]: deckFingerprint(saved),
          }));
        } else {
          const { deckId } = change;
          if (result.deckId !== deckId)
            throw new Error("deck_library_delete_response_invalid");
          setLocalDecks((current) =>
            current.filter((deck) => deck.deckId !== deckId),
          );
          setSavedDeckFingerprints((current) => {
            const next = { ...current };
            delete next[deckId];
            return next;
          });
          setSelectedLocalDeckId((current) =>
            current === deckId
              ? (localDecks.find((deck) => deck.deckId !== deckId)?.deckId ??
                null)
              : current,
          );
        }
        setDeckLibraryStoragePath(result.storagePath);
        setNotice(successNotice);
      } catch {
        if (deckLibraryContextRef.current === deckLibraryContext)
          setNotice(
            noticeT(
              "deck" in change ? "localDeckSaveFailed" : "deckDeleteFailed",
            ),
          );
      }
    });
  }

  function applyLoadedDecks(decks: EditableDeck[]) {
    setLocalDecks(decks);
    const savedSelection = window.localStorage.getItem(selectionStorageKey);
    setSelectedLocalDeckId(
      savedSelection === null
        ? (decks[0]?.deckId ?? null)
        : (decks.find((deck) => deck.deckId === savedSelection)?.deckId ??
            null),
    );
    selectionLoadedContext.current = deckLibraryContext;
    setSavedDeckFingerprints(
      Object.fromEntries(
        decks.map((deck) => [deck.deckId, deckFingerprint(deck)]),
      ),
    );
    callbacks.current.onLoadedDecks(decks);
  }

  return {
    localDecks,
    localDecksLoaded,
    localDecksLoadError,
    accountDeckBusy,
    deckLibraryStoragePath,
    savedDeckFingerprints,
    selectedLocalDeckId,
    setSelectedLocalDeckId,
    selectedDeck,
    selectedDeckDirty,
    deckImportText,
    setDeckImportText,
    deckExportText,
    copyStandardToAccount,
    createEmptyDeck,
    updateSelectedDeck,
    saveSelectedDeck,
    updateDeckCardQuantity,
    duplicateSelectedDeck,
    deleteSelectedDeck,
    exportSelectedDeck,
    importLocalDeck,
    libraryReady:
      !accountSession.account ||
      (localDecksLoaded && !localDecksLoadError && accountDeckWrites.isReady()),
  };
}
