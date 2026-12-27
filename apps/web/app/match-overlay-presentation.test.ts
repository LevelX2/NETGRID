import { describe, expect, it } from "vitest";
import { matchOverlayPresentation } from "./match-overlay-presentation";

describe("match overlay presentation", () => {
  it("shows a winning agenda access before the result modal", () => {
    expect(matchOverlayPresentation(winningAgendaInput())).toMatchObject({
      concludingAgendaAccessAwaitingConfirmation: true,
      showAccessReveal: true,
      showResultModal: false,
    });
  });

  it("releases the unchanged result after local access confirmation", () => {
    expect(
      matchOverlayPresentation(
        winningAgendaInput({ accessRevealDismissed: true }),
      ),
    ).toMatchObject({
      concludingAgendaAccessAwaitingConfirmation: false,
      showAccessReveal: false,
      showResultModal: true,
    });
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessRevealDismissed: true,
          resultDismissed: true,
        }),
      ).showResultModal,
    ).toBe(false);
  });

  it("keeps a lethal steal out of observer auto-dismiss until the agenda is confirmed", () => {
    const input = winningAgendaInput({
      runnerWonByAgendaPoints: false,
      terminalAccessFlatline: true,
    });
    for (const damagePresentationPending of [true, false]) {
      expect(matchOverlayPresentation({ ...input, damagePresentationPending })).toMatchObject({
        concludingAgendaAccessAwaitingConfirmation: true,
        showAccessReveal: true,
        showResultModal: false,
      });
    }
    expect(matchOverlayPresentation({ ...input, accessRevealDismissed: true })).toMatchObject({
      concludingAgendaAccessAwaitingConfirmation: false,
      showAccessReveal: false,
      showResultModal: true,
    });
  });

  it("shows a terminal damage window before the result modal", () => {
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessRevealAvailable: false,
          accessOutcomeKind: null,
          runnerWonByAgendaPoints: false,
          damagePresentationPending: true,
        }),
      ),
    ).toMatchObject({
      showAccessReveal: false,
      showResultModal: false,
    });
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessRevealAvailable: false,
          accessOutcomeKind: null,
          runnerWonByAgendaPoints: false,
          damagePresentationPending: false,
        }),
      ).showResultModal,
    ).toBe(true);
  });

  it("keeps a lethal accessed card visible before the flatline result", () => {
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessOutcomeKind: null,
          runnerWonByAgendaPoints: false,
          terminalAccessFlatline: true,
          damagePresentationPending: true,
        }),
      ),
    ).toMatchObject({
      showAccessReveal: true,
      showResultModal: false,
    });
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessOutcomeKind: null,
          runnerWonByAgendaPoints: false,
          terminalAccessFlatline: true,
          damagePresentationPending: false,
        }),
      ),
    ).toMatchObject({
      showAccessReveal: true,
      showResultModal: false,
    });
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessOutcomeKind: null,
          runnerWonByAgendaPoints: false,
          terminalAccessFlatline: true,
          damagePresentationPending: false,
          accessRevealDismissed: true,
        }),
      ).showResultModal,
    ).toBe(true);
  });

  it("keeps ordinary result and non-winning access behavior", () => {
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          accessRevealAvailable: false,
          accessOutcomeKind: null,
        }),
      ).showResultModal,
    ).toBe(true);
    expect(
      matchOverlayPresentation(
        winningAgendaInput({
          matchEnded: false,
          resultAvailable: false,
          runnerWonByAgendaPoints: false,
        }),
      ),
    ).toMatchObject({
      showAccessReveal: true,
      showResultModal: false,
    });
  });

  it("does not delay other game endings or non-access reveal windows", () => {
    expect(
      matchOverlayPresentation(
        winningAgendaInput({ runnerWonByAgendaPoints: false }),
      ).showResultModal,
    ).toBe(true);
    expect(
      matchOverlayPresentation(
        winningAgendaInput({ accessRevealKind: "archives_reveal" }),
      ).showResultModal,
    ).toBe(true);
  });
});

function winningAgendaInput(
  overrides: Partial<Parameters<typeof matchOverlayPresentation>[0]> = {},
): Parameters<typeof matchOverlayPresentation>[0] {
  return {
    accessRevealAvailable: true,
    accessRevealDismissed: false,
    accessRevealKind: "access",
    accessOutcomeKind: "stolen",
    matchEnded: true,
    damagePresentationPending: false,
    resultAvailable: true,
    resultDismissed: false,
    runnerWonByAgendaPoints: true,
    terminalAccessFlatline: false,
    ...overrides,
  };
}
