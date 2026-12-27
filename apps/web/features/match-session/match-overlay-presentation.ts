import type { AccessPresentationOutcomeKind } from "../actions/access-presentation";

export type MatchOverlayPresentation = {
  concludingAgendaAccessAwaitingConfirmation: boolean;
  showAccessReveal: boolean;
  showResultModal: boolean;
};

export function matchOverlayPresentation(input: {
  accessRevealAvailable: boolean;
  accessRevealDismissed: boolean;
  accessRevealKind: string | null;
  accessOutcomeKind: AccessPresentationOutcomeKind | null;
  matchEnded: boolean;
  damagePresentationPending: boolean;
  resultAvailable: boolean;
  resultDismissed: boolean;
  runnerWonByAgendaPoints: boolean;
  terminalAccessFlatline: boolean;
}): MatchOverlayPresentation {
  const accessAwaitingConfirmation =
    input.accessRevealAvailable && !input.accessRevealDismissed;
  const concludingAgendaAccessAwaitingConfirmation =
    input.matchEnded &&
    (input.runnerWonByAgendaPoints || input.terminalAccessFlatline) &&
    accessAwaitingConfirmation &&
    input.accessRevealKind === "access" &&
    input.accessOutcomeKind === "stolen";
  const concludingFlatlineAccessAwaitingConfirmation =
    input.matchEnded &&
    input.terminalAccessFlatline &&
    accessAwaitingConfirmation &&
    input.accessRevealKind === "access";
  const showAccessReveal =
    accessAwaitingConfirmation &&
    (!input.matchEnded ||
      concludingAgendaAccessAwaitingConfirmation ||
      concludingFlatlineAccessAwaitingConfirmation);
  return {
    concludingAgendaAccessAwaitingConfirmation,
    showAccessReveal,
    showResultModal:
      input.resultAvailable &&
      !input.resultDismissed &&
      !concludingAgendaAccessAwaitingConfirmation &&
      !concludingFlatlineAccessAwaitingConfirmation &&
      !input.damagePresentationPending,
  };
}

export function boardOverlayVisibility(input: {
  activeMatchIsGame: boolean;
  matchEnded: boolean;
  hasView: boolean;
  phoneBoard: boolean;
  floating: boolean;
  runActive: boolean;
  inlineRun: boolean;
  pendingChoice: boolean;
  floatingPanelNeededDuringRun: boolean;
}) {
  const active = input.activeMatchIsGame && !input.matchEnded && input.hasView;
  return {
    showFloatingActionPanel:
      active &&
      !input.phoneBoard &&
      input.floating &&
      (!input.runActive || input.floatingPanelNeededDuringRun),
    showRunWindow:
      active && input.runActive && !(input.inlineRun && input.pendingChoice),
  };
}
