import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { isEncounterAugmentationSource } from "../run/encounter-augmentation";
import { agendaPoints, visibleCorpCard } from "./card-view";
import { bindRunEncounterProjectionQuote } from "./run-encounter-projection-quote";

/** Witness the exact native prefix rather than inferring a win from the card
 * name or visible subtypes. Resolve both sides of bounded public encounter
 * choices; abandon opaque responses, randomness or private reveals. No IDs of ICE or
 * the agenda, even though the witnessed agenda is already faceup. */
export function visibleProtectedRunInstallationQuote(
  state: GameState,
  install: LegalAction,
  actions: (state: GameState) => LegalAction[],
): LegalAction["runnerProtectedRunInstallationQuote"] {
  if (
    install.type !== "install_card" ||
    install.side !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.pendingChoice ||
    state.run ||
    state.runner.clicks < 2 ||
    !state.runner.grip.includes(install.source)
  )
    return;
  const source = state.cardInstances[install.source];
  const ability =
    source &&
    engineCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
      (entry) =>
        entry.kind === "activated" &&
        entry.effects.length === 1 &&
        entry.effects[0]?.kind === "make_run" &&
        entry.effects[0].ignoreApSubroutinesAndNetCoreDamage === true,
    );
  if (!source || !ability) return;
  const publicFort = state.corp.servers.filter(
    (server) =>
      server.kind === "remote" &&
      server.root.length === 1 &&
      server.ice.length > 0 &&
      server.ice.every(
        (id) =>
          state.cardInstances[id]?.rezzed &&
          visibleCorpCard(state, id, "runner", "ice").known,
      ),
  );
  const winningFort = publicFort
    .flatMap((server) => {
      const agenda = visibleCorpCard(state, server.root[0]!, "runner", "root");
      if (
        !agenda.known ||
        !agenda.definitionId ||
        agenda.type !== "agenda" ||
        (agenda.agendaPoints ?? 0) + agendaPoints(state, "runner") <
          state.agendaPointsToWin
      )
        return [];
      return [{ serverId: server.id, agenda }];
    })
    .slice(0, 4);
  if (!winningFort.length) return;
  const paid = projectLegalActionForQuote(state, install);
  if (
    !paid.runner.rig.hardware.includes(source.instanceId) ||
    paid.activeSide !== "runner" ||
    paid.pendingChoice ||
    paid.winner ||
    paid.timingPoint !== "runner_action.main" ||
    paid.runnerCostPenaltySupportWindow ||
    installationQuotePrivateBoundaryCrossed(state, paid, source.instanceId)
  )
    return;
  const starts = actions(paid);
  for (const { serverId, agenda } of winningFort) {
    const start = starts.find(
      (a) =>
        a.type === "activated_card_ability" &&
        a.source === source.instanceId &&
        a.payload?.serverId === serverId,
    );
    if (!start?.abilityRef) continue;
    bindRunEncounterProjectionQuote(paid, start);
    const bound = start.runEncounterProjectionQuote;
    if (
      !bound?.ignoreApSubroutinesAndNetCoreDamage ||
      bound.ice.some((ice) => !!ice.effectiveRunQuote?.subroutines.length)
    )
      continue;
    const remainder = projectLegalActionForQuote(paid, start);
    const victoryCredits = witnessVictory(
      paid,
      remainder,
      source.instanceId,
      serverId,
      agenda.instanceId,
      actions,
      { remaining: 24 },
      0,
    );
    if (victoryCredits !== undefined)
      return {
        schemaVersion: 1,
        stateVersion: state.stateVersion,
        installActionId: install.actionId,
        sourceCardInstanceId: source.instanceId,
        sourceDefinitionId: source.definitionId,
        activationAbilityId: bound.sourceAbilityId,
        targetServerId: serverId,
        agendaDefinitionId: agenda.definitionId!,
        installCredits: Math.max(0, state.runner.credits - paid.runner.credits),
        creditsAfterVictory: victoryCredits,
      };
  }
}

function witnessVictory(
  paid: GameState,
  current: GameState,
  sourceId: CardInstanceId,
  fort: Exclude<ServerId, "new_remote">,
  agendaId: CardInstanceId,
  actions: (state: GameState) => LegalAction[],
  budget: { remaining: number },
  depth: number,
): number | undefined {
  const active = current.run;
  if (
    budget.remaining-- <= 0 ||
    depth >= 12 ||
    current.winner ||
    current.runnerCostPenaltySupportWindow ||
    current.trace ||
    !active ||
    active.attackedServerId !== fort ||
    (active.breach?.serverId ?? active.accessServerOverride ?? fort) !== fort ||
    installationQuotePrivateBoundaryCrossed(paid, current, sourceId)
  )
    return;
  const choice = current.pendingChoice;
  if (choice) {
    if (
      choice.side !== "corp" ||
      choice.visibility !== "public" ||
      !isEncounterAugmentationSource(choice.source) ||
      choice.sourceCardInstanceId !== active.encounteredIceId ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1 ||
      choice.options.length !== 2
    )
      return;
    const offer = actions(current).find(
      (a) => a.type === "resolve_choice" && a.side === "corp",
    );
    if (!offer) return;
    let minimum = Infinity;
    for (const option of choice.options) {
      const next = projectLegalActionForQuote(current, offer, {
        choiceId: choice.choiceId,
        selectedOptionIds: [option.id],
      });
      const credits = witnessVictory(
        paid,
        next,
        sourceId,
        fort,
        agendaId,
        actions,
        budget,
        depth + 1,
      );
      if (credits === undefined) return;
      minimum = Math.min(minimum, credits);
    }
    return minimum;
  }
  if (current.activeSide !== "runner") return;
  const offered = actions(current);
  if (active.accessedCardId) {
    if (active.accessedCardId !== agendaId) return;
    const steal = offered.find(
      (a) => a.type === "steal_agenda" && a.source === agendaId,
    );
    if (!steal) return;
    const finish = projectLegalActionForQuote(current, steal);
    if (
      finish.winner === "runner" &&
      finish.runner.scoreArea.includes(agendaId) &&
      !installationQuotePrivateBoundaryCrossed(current, finish, sourceId)
    )
      return finish.runner.credits;
    return;
  }
  const continuations = offered.filter(
    (a) => a.type === "continue_run" || a.type === "access_card",
  );
  if (continuations.length !== 1) return;
  const next = projectLegalActionForQuote(current, continuations[0]!);
  return witnessVictory(
    paid,
    next,
    sourceId,
    fort,
    agendaId,
    actions,
    budget,
    depth + 1,
  );
}
