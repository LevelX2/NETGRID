"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DeckSnapshot } from "./deck-api-types";
import { type StandardDeck } from "../account/account-deck-client";
import {
  INITIAL_STANDARD_DECK_CATALOG_STATE,
  beginStandardDeckCatalogLoad,
  completeStandardDeckCatalogLoad,
  failStandardDeckCatalogLoad,
  requestStandardDeckCatalogWithRetry,
  standardDeckCatalogDiagnostic,
} from "../account/standard-deck-catalog-state";

export function useStandardDeckCatalog() {
  const [deckSnapshots, setDeckSnapshots] = useState<DeckSnapshot[]>([]);
  const [standardDecks, setStandardDecks] = useState<StandardDeck[]>([]);
  const [standardDecksLoaded, setStandardDecksLoaded] = useState(false);
  const [standardDeckCatalogState, setStandardDeckCatalogState] = useState(
    INITIAL_STANDARD_DECK_CATALOG_STATE,
  );
  const standardDeckCatalogRequestIdRef = useRef(0);
  const standardDeckCatalogAttemptRef = useRef(0);
  const reloadStandardDeckCatalog = useCallback(() => {
    const requestId = standardDeckCatalogRequestIdRef.current + 1;
    standardDeckCatalogRequestIdRef.current = requestId;
    const attempt = standardDeckCatalogAttemptRef.current + 1;
    standardDeckCatalogAttemptRef.current = attempt;
    setStandardDeckCatalogState((current) =>
      beginStandardDeckCatalogLoad(current, attempt),
    );
    void requestStandardDeckCatalogWithRetry({
      isCurrent: () => standardDeckCatalogRequestIdRef.current === requestId,
    })
      .then((data) => {
        if (standardDeckCatalogRequestIdRef.current !== requestId) return;
        setStandardDecks(data.catalog.decks);
        setDeckSnapshots(data.catalog.snapshots);
        setStandardDeckCatalogState((current) =>
          completeStandardDeckCatalogLoad(current, new Date().toISOString()),
        );
      })
      .catch((error) => {
        if (standardDeckCatalogRequestIdRef.current !== requestId) return;
        const occurredAt = new Date().toISOString();
        setStandardDeckCatalogState((current) =>
          failStandardDeckCatalogLoad(
            current,
            standardDeckCatalogDiagnostic(error, attempt, occurredAt),
          ),
        );
      })
      .finally(() => {
        if (standardDeckCatalogRequestIdRef.current === requestId)
          setStandardDecksLoaded(true);
      });
  }, []);
  useEffect(() => {
    reloadStandardDeckCatalog();
    return () => {
      standardDeckCatalogRequestIdRef.current += 1;
    };
  }, [reloadStandardDeckCatalog]);
  return {
    standardDecks,
    standardDeckCatalogState,
    deckSnapshots,
    standardDecksLoaded,
    reloadStandardDeckCatalog,
  };
}
