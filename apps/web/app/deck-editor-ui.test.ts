import { describe, expect, it } from "vitest";
import { deckAgendaStatusForEditor } from "./deck-editor-ui";

const agenda = (points: number) => ({
  type: "agenda",
  numeric: { agendaPoints: points },
});

const ice = {
  type: "ice",
  numeric: { agendaPoints: null },
};

describe("deck editor agenda status", () => {
  it.each([45, 46, 50, 55, 60])(
    "uses the selected classical rule at %s cards",
    (count) => {
      const status = deckAgendaStatusForEditor(
        {
          side: "corp",
          formatProfileId: "one_fifteenth",
          cards: [{ cardId: 432, quantity: count }],
        },
        { 432: agenda(4) },
      );
      expect(status?.minimumAgendaPoints).toBe(2 * Math.ceil(count / 5));
      expect(status?.missingAgendaPoints).toBe(0);
    },
  );

  it("reports an unknown rule explicitly and does not declare the deck complete", () => {
    const status = deckAgendaStatusForEditor(
      {
        side: "corp",
        formatProfileId: "unknown",
        cards: [{ cardId: 432, quantity: 45 }],
      },
      { 432: agenda(4) },
    );
    expect(status).toMatchObject({
      minimumAgendaPoints: null,
      missingAgendaPoints: null,
    });
  });

  it("does not treat unknown agenda points as zero", () => {
    const status = deckAgendaStatusForEditor(
      {
        side: "corp",
        formatProfileId: "unlimited",
        cards: [{ cardId: 432, quantity: 45 }],
      },
      { 432: { type: "agenda", numeric: { agendaPoints: null } } },
    );
    expect(status).toMatchObject({
      agendaPoints: null,
      missingAgendaPoints: null,
      detailsComplete: false,
    });
  });
  it("keeps the minimum-card agenda floor while a corp deck is still below minimum size", () => {
    const status = deckAgendaStatusForEditor(
      {
        side: "corp",
        formatProfileId: "unlimited",
        cards: [
          { cardId: 9129, quantity: 3 },
          { cardId: 9136, quantity: 2 },
        ],
      },
      {
        9129: agenda(1),
        9136: ice,
      },
    );

    expect(status).toMatchObject({
      agendaPoints: 3,
      minimumAgendaPoints: 18,
      missingAgendaPoints: 15,
      totalCards: 5,
      effectiveCardsForMinimum: 45,
      detailsComplete: true,
    });
  });

  it("raises the displayed agenda minimum as a corp deck grows above the minimum deck size", () => {
    const status = deckAgendaStatusForEditor(
      {
        side: "corp",
        formatProfileId: "unlimited",
        cards: [
          { cardId: 9135, quantity: 4 },
          { cardId: 9136, quantity: 42 },
        ],
      },
      {
        9135: agenda(2),
        9136: ice,
      },
    );

    expect(status).toMatchObject({
      agendaPoints: 8,
      minimumAgendaPoints: 20,
      missingAgendaPoints: 12,
      totalCards: 46,
      effectiveCardsForMinimum: 46,
      detailsComplete: true,
    });
  });

  it("waits for agenda card details before reporting agenda points", () => {
    const status = deckAgendaStatusForEditor(
      {
        side: "corp",
        formatProfileId: "unlimited",
        cards: [
          { cardId: 9135, quantity: 2 },
          { cardId: 9136, quantity: 16 },
        ],
      },
      {},
      new Map([
        [9135, { type: "agenda" }],
        [9136, { type: "ice" }],
      ]),
    );

    expect(status).toMatchObject({
      agendaPoints: null,
      minimumAgendaPoints: 18,
      missingAgendaPoints: null,
      detailsComplete: false,
    });
  });

  it("does not wait for non-agenda details when catalog card types are already known", () => {
    const status = deckAgendaStatusForEditor(
      {
        side: "corp",
        formatProfileId: "unlimited",
        cards: [
          { cardId: 9135, quantity: 4 },
          { cardId: 9136, quantity: 14 },
        ],
      },
      {
        9135: agenda(2),
      },
      new Map([
        [9135, { type: "agenda" }],
        [9136, { type: "ice" }],
      ]),
    );

    expect(status).toMatchObject({
      agendaPoints: 8,
      minimumAgendaPoints: 18,
      missingAgendaPoints: 10,
      detailsComplete: true,
    });
  });

  it("does not show an agenda status for runner decks", () => {
    expect(
      deckAgendaStatusForEditor(
        {
          side: "runner",
          formatProfileId: "unlimited",
          cards: [{ cardId: 9137, quantity: 1 }],
        },
        { 9137: agenda(1) },
      ),
    ).toBeNull();
  });
});
