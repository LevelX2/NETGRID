import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ResolvedGameEffect,
} from "@netgrid/shared";

function activeAgendaScoreLicenses(state: GameState) {
  return state.runner.rig.resources.flatMap((id) => {
    const card = state.cardInstances[id];
    if (
      !card ||
      !card.faceup ||
      card.maintenance ||
      card.controller !== "runner"
    )
      return [];
    const rule = engineCardByDefinitionId(card.definitionId)?.engine
      .runnerAgendaScoreLicense;
    return rule ? [{ card, rule }] : [];
  });
}

export function runnerAgendaWinBlocked(state: GameState): boolean {
  return activeAgendaScoreLicenses(state).length > 0;
}

/** Apply only when an actual card is newly scored/liberated, not when the
 * Runner's unattached point pool changes or a board test harness moves a card. */
export function runnerScoreLicenseEffects(
  state: GameState,
  scored: CardInstanceId,
): ResolvedGameEffect[] {
  return activeAgendaScoreLicenses(state).map(({ card, rule }) => {
    state.corp.badPublicity += rule.scoreBadPublicity;
    return {
      effectId: `${card.instanceId}:runner_agenda_score:${scored}:${state.stateVersion}`,
      kind: "add_bad_publicity",
      visibility: "public",
      side: "corp",
      amount: rule.scoreBadPublicity,
      corpBadPublicityAfter: state.corp.badPublicity,
      reason: "runner_scored_agenda_license",
      sourceDefinitionId: card.definitionId,
    };
  });
}

export function applyRunnerScoreLicense(
  state: GameState,
  scored: CardInstanceId,
  action?: LegalAction,
): void {
  const effects = runnerScoreLicenseEffects(state, scored);
  if (!action || effects.length === 0) return;
  (action.resolvedEffects ??= []).push(...effects);
  action.payload = {
    ...action.payload,
    badPublicityAdded:
      Number(action.payload?.badPublicityAdded ?? 0) +
      effects.reduce((sum, effect) => sum + (effect.amount ?? 0), 0),
    corpBadPublicityAfter: state.corp.badPublicity,
  };
}
