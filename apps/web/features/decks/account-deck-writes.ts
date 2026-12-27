import type { AccountFetch } from "../account/account-client";
import {
  createAccountDeck,
  deleteAccountDeck,
  updateAccountDeck,
  type AccountDeck,
} from "../account/account-deck-client";
import { deckFingerprint, type EditableDeck } from "./deck-table-model";

type Update<T> = (current: T) => T;

type AccountDeckWritesOptions = {
  isCurrent(): boolean;
  csrfToken(): string;
  updateDrafts(update: Update<EditableDeck[]>): void;
  updateFingerprints(update: Update<Record<string, string>>): void;
  onBusy(busy: boolean): void;
  fetcher?: AccountFetch;
};

export class AccountDeckWriteError extends Error {
  constructor(
    readonly code: "library_not_ready" | "deck_not_found" | "response_invalid",
  ) {
    super(`account_deck_write_${code}`);
    this.name = "AccountDeckWriteError";
  }
}

/** Saved records belong to one account session; drafts remain owned by the editor. */
export function createAccountDeckWrites(options: AccountDeckWritesOptions) {
  let records: AccountDeck[] = [];
  let ready = false;
  let tail = Promise.resolve();
  let pending = 0;

  function enqueue<T>(operation: () => Promise<T | null>): Promise<T | null> {
    if (!options.isCurrent()) return Promise.resolve(null);
    if (!ready)
      return Promise.reject(new AccountDeckWriteError("library_not_ready"));
    pending += 1;
    if (options.isCurrent()) options.onBusy(true);
    const result = tail
      .then(async () => {
        if (!options.isCurrent()) return null;
        try {
          return await operation();
        } catch (error) {
          if (!options.isCurrent()) return null;
          throw error;
        }
      })
      .finally(() => {
        pending -= 1;
        if (options.isCurrent()) options.onBusy(pending > 0);
      });
    // Keep later explicit requests executable; the caller still receives this rejection.
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  function recordSavedFingerprint(saved: EditableDeck) {
    options.updateFingerprints((current) =>
      options.isCurrent()
        ? { ...current, [saved.deckId]: deckFingerprint(saved) }
        : current,
    );
  }

  return {
    isCurrent: options.isCurrent,
    isReady: () => ready && options.isCurrent(),
    loadRecords(loaded: AccountDeck[]) {
      if (!options.isCurrent()) return;
      records = [...loaded];
      ready = true;
    },
    savedDeck(deckId: string): EditableDeck | undefined {
      return options.isCurrent()
        ? records.find((record) => record.cloudDeckId === deckId)?.deck
        : undefined;
    },
    save(deck: EditableDeck): Promise<EditableDeck | null> {
      const submitted = structuredClone(deck);
      const submittedFingerprint = deckFingerprint(submitted);
      return enqueue(async () => {
        const current = records.find(
          (record) => record.cloudDeckId === submitted.deckId,
        );
        if (!current) throw new AccountDeckWriteError("deck_not_found");
        const result = await updateAccountDeck(
          submitted,
          current.deckVersion,
          options.csrfToken(),
          options.fetcher,
        );
        if (!options.isCurrent()) return null;
        const saved = result.deck;
        if (
          saved.cloudDeckId !== submitted.deckId ||
          saved.deck.deckId !== submitted.deckId ||
          !Number.isSafeInteger(saved.deckVersion) ||
          saved.deckVersion <= current.deckVersion
        )
          throw new AccountDeckWriteError("response_invalid");
        records = records.map((record) =>
          record.cloudDeckId === saved.cloudDeckId ? saved : record,
        );
        options.updateDrafts((drafts) =>
          options.isCurrent()
            ? drafts.map((draft) =>
                draft.deckId === submitted.deckId &&
                deckFingerprint(draft) === submittedFingerprint
                  ? saved.deck
                  : draft,
              )
            : drafts,
        );
        recordSavedFingerprint(saved.deck);
        return saved.deck;
      });
    },
    create(deck: EditableDeck): Promise<EditableDeck | null> {
      const submitted = structuredClone(deck);
      return enqueue(async () => {
        const result = await createAccountDeck(
          submitted,
          options.csrfToken(),
          options.fetcher,
        );
        if (!options.isCurrent()) return null;
        const saved = result.deck;
        if (
          !saved.cloudDeckId ||
          saved.deck.deckId !== saved.cloudDeckId ||
          !Number.isSafeInteger(saved.deckVersion) ||
          saved.deckVersion < 1 ||
          records.some((record) => record.cloudDeckId === saved.cloudDeckId)
        )
          throw new AccountDeckWriteError("response_invalid");
        records = [...records, saved];
        options.updateDrafts((drafts) =>
          options.isCurrent() ? [...drafts, saved.deck] : drafts,
        );
        recordSavedFingerprint(saved.deck);
        return saved.deck;
      });
    },
    remove(deckId: string): Promise<string | null> {
      return enqueue(async () => {
        await deleteAccountDeck(deckId, options.csrfToken(), options.fetcher);
        if (!options.isCurrent()) return null;
        records = records.filter((record) => record.cloudDeckId !== deckId);
        options.updateDrafts((drafts) =>
          options.isCurrent()
            ? drafts.filter((draft) => draft.deckId !== deckId)
            : drafts,
        );
        options.updateFingerprints((current) => {
          if (!options.isCurrent()) return current;
          const next = { ...current };
          delete next[deckId];
          return next;
        });
        return deckId;
      });
    },
  };
}
