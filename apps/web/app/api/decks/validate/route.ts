import { NextResponse } from "next/server";
import { deckValidationResponse } from "../deck-data";
import { DeckCardIdentifierError, type EditableDeck } from "@netgrid/decks";
import { isApiMatchCardPool, isRulesFormatId } from "@netgrid/shared";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    deck?: EditableDeck;
    matchCardPool?: unknown;
    rulesFormatId?: unknown;
    snapshot?: boolean;
  };
  if (!body.deck)
    return NextResponse.json(
      { error: { code: "deck_missing", message: "Deck fehlt." } },
      { status: 400 },
    );
  if (
    (body.matchCardPool !== undefined &&
      !isApiMatchCardPool(body.matchCardPool)) ||
    (body.rulesFormatId !== undefined && !isRulesFormatId(body.rulesFormatId))
  )
    return NextResponse.json(
      {
        error: {
          code: "deck_validation_context_invalid",
          message: "Kartenpool oder Regelformat ist ungültig.",
        },
      },
      { status: 400 },
    );
  try {
    const response = deckValidationResponse(body.deck, {
      ...(isApiMatchCardPool(body.matchCardPool)
        ? { matchCardPool: body.matchCardPool }
        : {}),
      ...(isRulesFormatId(body.rulesFormatId)
        ? { rulesFormatId: body.rulesFormatId }
        : {}),
      ...(body.snapshot === false ? { snapshot: false } : {}),
    });
    return NextResponse.json(response.body, { status: response.status });
  } catch (error) {
    if (!(error instanceof DeckCardIdentifierError)) throw error;
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: 400 },
    );
  }
}
