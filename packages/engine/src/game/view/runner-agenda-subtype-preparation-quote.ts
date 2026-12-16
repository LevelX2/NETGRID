import type { GameState, LegalAction } from "@netgrid/shared";
import {
  agendaSubtypeLicenseChoice,
  runnerAgendaSubtypeBonus,
} from "../install/runner-agenda-subtype-license";
import { definitionFor } from "../state/card-server-lookup";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { agendaPoints, visibleCorpCard } from "./card-view";
import { witnessKnownAgendaVictory } from "./protected-run-installation-quote";

/** Bounded proof for a known, open, empty-ICE fort. No modeled response,
 * randomness or hidden agenda can certify a preparatory subtype change. */
export function visibleRunnerAgendaSubtypePreparationQuote(
  state: GameState,
  action: LegalAction,
  actions: (state: GameState) => LegalAction[],
): LegalAction["runnerAgendaSubtypePreparationQuote"] {
  if (
    action.side !== "runner" ||
    (action.type !== "install_card" &&
      (action.type !== "trigger_ability" ||
        action.payload?.runnerAbility !== "change_license_agenda_subtype")) ||
    state.timingPoint !== "runner_action.main" ||
    state.pendingChoice ||
    state.run ||
    state.runner.clicks < 2
  )
    return;
  const instance = state.cardInstances[action.source];
  if (!instance) return;
  const subtype = agendaSubtypeLicenseChoice(
    instance.definitionId,
    action.payload?.selectedSubtype,
  );
  if (!subtype) return;
  const beforePoints = agendaPoints(state, "runner");
  const liveForts = state.corp.servers
    .filter(
      (s) => s.kind === "remote" && s.ice.length === 0 && s.root.length > 0,
    )
    .flatMap((s) => {
      const cards = s.root.map((id) =>
        visibleCorpCard(state, id, "runner", "root"),
      );
      if (
        cards.some(
          (card) => !card.known || (card.type !== "agenda" && !card.rezzed),
        )
      )
        return [];
      const agendas = cards.filter((card) => card.type === "agenda");
      const agenda = agendas[0];
      if (!agenda || agendas.length !== 1) return [];
      const points = agenda.agendaPoints ?? 0;
      if (
        !agenda.definitionId ||
        beforePoints + points + 1 < state.agendaPointsToWin ||
        beforePoints + points >= state.agendaPointsToWin ||
        runnerAgendaSubtypeBonus(state, definitionFor(state, agenda.instanceId))
      )
        return [];
      return [{ s, agenda }];
    })
    .slice(0, 3);
  if (!liveForts.length) return;
  const prepared = projectLegalActionForQuote(state, action);
  if (
    prepared.pendingChoice ||
    prepared.winner ||
    prepared.run ||
    prepared.activeSide !== "runner" ||
    !prepared.runner.rig.resources.includes(instance.instanceId) ||
    prepared.cardInstances[instance.instanceId]?.selectedSubtype !== subtype ||
    installationQuotePrivateBoundaryCrossed(
      state,
      prepared,
      instance.instanceId,
    )
  )
    return;
  const offered = actions(prepared);
  for (const { s, agenda } of liveForts) {
    const boost = runnerAgendaSubtypeBonus(
      prepared,
      definitionFor(prepared, agenda.instanceId),
    );
    if (
      !boost ||
      boost.definitionId !== instance.definitionId ||
      boost.subtype !== subtype
    )
      continue;
    const run = offered.find(
      (r) => r.type === "start_run" && r.payload?.serverId === s.id,
    );
    if (!run) continue;
    const next = projectLegalActionForQuote(prepared, run);
    const credits = witnessKnownAgendaVictory(
      prepared,
      next,
      instance.instanceId,
      s.id,
      agenda.instanceId,
      actions,
      { remaining: 12 },
      0,
      false,
    );
    if (credits === undefined) continue;
    return {
      stateVersion: state.stateVersion,
      preparationActionId: action.actionId,
      sourceDefinitionId: instance.definitionId,
      subtype,
      targetServerId: s.id,
      agendaDefinitionId: agenda.definitionId!,
      creditsAfterVictory: credits,
    };
  }
}
