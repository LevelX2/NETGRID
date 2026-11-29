import { NextResponse } from "next/server";
import { deckValidationResponse } from "../deck-data";
import { DeckCardIdentifierError, type EditableDeck } from "@netgrid/decks";
import { isApiMatchCardPool } from "@netgrid/shared";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    deck?: EditableDeck;
    matchCardPool?: unknown;
  };
  if (!body.deck)
    return NextResponse.json(
      { error: { code: "deck_missing", message: "Deck fehlt." } },
      { status: 400 },
    );
  try {
    const response = deckValidationResponse(
      body.deck,
      isApiMatchCardPool(body.matchCardPool)
        ? { matchCardPool: body.matchCardPool }
        : {},
    );
    return NextResponse.json(response.body, { status: response.status });
  } catch (error) {
    if (!(error instanceof DeckCardIdentifierError)) throw error;
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: 400 },
    );
  }
}
