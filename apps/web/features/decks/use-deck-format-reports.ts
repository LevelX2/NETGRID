"use client";
import { useEffect, useMemo, useState } from "react";
import {
  RULES_FORMAT_IDS,
  RULES_FORMAT_REVISION,
  type ApiMatchCardPool,
} from "@netgrid/shared";
import {
  assertDeckValidationIssues,
  type DeckFormatReport,
  type EditableDeck,
} from "@netgrid/decks";

export type DeckFormatInput = Pick<
  EditableDeck,
  | "name"
  | "side"
  | "identityCardId"
  | "cards"
  | "cardPoolSnapshotId"
  | "formatProfileId"
>;

export function deckFormatInputKey(deck: DeckFormatInput): string {
  return JSON.stringify([
    deck.name,
    deck.side,
    deck.identityCardId,
    deck.cards
      .map((entry) => [entry.cardId, entry.quantity])
      .sort((a, b) => a[0]! - b[0]!),
  ]);
}

export function useDeckFormatReports(
  decks: DeckFormatInput[],
  pool?: ApiMatchCardPool,
) {
  const request = useMemo(() => {
    const unique = new Map(
      decks.map((deck) => [deckFormatInputKey(deck), deck]),
    );
    return JSON.stringify({
      decks: [...unique.values()],
      ...(pool ? { matchCardPool: pool } : {}),
    });
  }, [decks, pool]);
  const [response, setResponse] = useState<{
    request: string;
    reports?: Map<string, DeckFormatReport[]>;
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    const inputs = (JSON.parse(request) as { decks: DeckFormatInput[] }).decks;
    if (inputs.length === 0) {
      setResponse({ request, reports: new Map() });
      return;
    }
    void fetch("/api/decks/formats", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: request,
      signal: controller.signal,
    })
      .then(async (result) => {
        if (!result.ok) throw Error("deck_format_comparison_failed");
        const body = (await result.json()) as {
          reports?: DeckFormatReport[][];
        };
        if (
          !Array.isArray(body.reports) ||
          body.reports.length !== inputs.length
        )
          throw Error("deck_format_report_incomplete");
        for (const reports of body.reports) {
          if (
            reports.length !== RULES_FORMAT_IDS.length ||
            reports.some(
              (report, index) =>
                report.rulesFormatId !== RULES_FORMAT_IDS[index] ||
                report.revision !== RULES_FORMAT_REVISION,
            )
          )
            throw Error("deck_format_revision_mismatch");
          for (const report of reports)
            assertDeckValidationIssues(report.validation);
        }
        if (!controller.signal.aborted)
          setResponse({
            request,
            reports: new Map(
              inputs.map((deck, index) => [
                deckFormatInputKey(deck),
                body.reports![index]!,
              ]),
            ),
          });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setResponse({
            request,
            error:
              error instanceof Error
                ? error.message
                : "deck_format_comparison_failed",
          });
      });
    return () => controller.abort();
  }, [request]);
  return {
    reportsFor: (deck: DeckFormatInput): DeckFormatReport[] | undefined =>
      response?.request === request
        ? response.reports?.get(deckFormatInputKey(deck))
        : undefined,
    loading: response?.request !== request,
    error: response?.request === request ? response.error : undefined,
  };
}
