import { NextResponse } from "next/server";
import { DeckCardIdentifierError, type EditableDeck } from "@netgrid/decks";
import { isApiMatchCardPool } from "@netgrid/shared";
import { deckFormatComparison } from "../deck-data";

/** Read-only comparison: neither saves drafts nor creates match snapshots. */
export async function POST(request: Request) {
  const body = (await request.json()) as {
    decks?: EditableDeck[];
    matchCardPool?: unknown;
  };
  if (
    !Array.isArray(body.decks) ||
    (body.matchCardPool !== undefined &&
      !isApiMatchCardPool(body.matchCardPool))
  )
    return NextResponse.json(
      { error: { code: "deck_validation_context_invalid" } },
      { status: 400 },
    );
  try {
    return NextResponse.json({
      reports: deckFormatComparison(
        body.decks,
        isApiMatchCardPool(body.matchCardPool) ? body.matchCardPool : undefined,
      ),
    });
  } catch (error) {
    if (!(error instanceof DeckCardIdentifierError)) throw error;
    return NextResponse.json({ error: { code: error.code } }, { status: 400 });
  }
}
