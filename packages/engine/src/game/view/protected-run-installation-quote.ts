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
  const model = source && engineCardByDefinitionId(source.definitionId);
  const supportsSetup = model?.engine.abilities?.some((entry) => {
    const effect = entry.effects[0];
    return (
      entry.kind === "activated" &&
      entry.effects.length === 1 &&
      effect?.kind === "make_run" &&
      (effect.ignoreApSubroutinesAndNetCoreDamage === true ||
        (effect.encounterIceStrengthDelta ?? 0) < 0 ||
        effect.setEncounterIceBaseStrengthToZeroForChosenSubtype === true)
    );
  });
  if (!source || !supportsSetup) return;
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
    (!paid.runner.rig.hardware.includes(source.instanceId) &&
      !paid.runner.rig.resources.includes(source.instanceId)) ||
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
    const choices = starts
      .filter(
        (a) =>
          a.type === "activated_card_ability" &&
          a.source === source.instanceId &&
          a.payload?.serverId === serverId,
      )
      .slice(0, 4);
    for (const start of choices) {
      if (!start.abilityRef) continue;
      bindRunEncounterProjectionQuote(paid, start);
      const bound = start.runEncounterProjectionQuote;
      if (!bound || bound.targetServerId !== serverId) continue;
      const strengthAdjustment =
        (bound.encounterIceStrengthDelta ?? 0) < 0 ||
        bound.encounterIceBaseStrengthZeroSubtype !== undefined;
      const existingProtection =
        bound.ignoreApSubroutinesAndNetCoreDamage === true &&
        !bound.ice.some((ice) => !!ice.effectiveRunQuote?.subroutines.length);
      if (!existingProtection && !strengthAdjustment) continue;
      const remainder = projectLegalActionForQuote(paid, start);
      const victoryCredits = witnessKnownAgendaVictory(
        paid,
        remainder,
        source.instanceId,
        serverId,
        agenda.instanceId,
        actions,
        { remaining: 24 },
        0,
        strengthAdjustment,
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
          installCredits: Math.max(
            0,
            state.runner.credits - paid.runner.credits,
          ),
          creditsAfterVictory: victoryCredits,
        };
    }
  }
}

export function witnessKnownAgendaVictory(
  paid: GameState,
  current: GameState,
  sourceId: CardInstanceId,
  fort: Exclude<ServerId, "new_remote">,
  agendaId: CardInstanceId,
  actions: (state: GameState) => LegalAction[],
  budget: { remaining: number },
  depth: number,
  strengthAdjustment: boolean,
  optionalLicenseSource?: CardInstanceId,
  allowNonterminalSteal = false,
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
      const credits = witnessKnownAgendaVictory(
        paid,
        next,
        sourceId,
        fort,
        agendaId,
        actions,
        budget,
        depth + 1,
        strengthAdjustment,
        optionalLicenseSource,
        allowNonterminalSteal,
      );
      if (credits === undefined) return;
      minimum = Math.min(minimum, credits);
    }
    return minimum;
  }
  if (current.activeSide !== "runner") return;
  const offered = actions(current);
  if (active.accessedCardId) {
    if (active.accessedCardId !== agendaId) {
      // Only a public, already active root may precede the known agenda.
      // Declining to trash preserves its costs for the actual steal transition.
      const id = active.accessedCardId;
      const root = paid.corp.servers.find((s) => s.id === fort)?.root;
      if (!root?.includes(id) || !paid.cardInstances[id]?.rezzed) return;
      const card = visibleCorpCard(paid, id, "runner", "root");
      if (!card.known || card.type === "agenda") return;
      const decline = offered.find((a) => a.type === "decline_trash");
      if (!decline) return;
      return witnessKnownAgendaVictory(
        paid,
        projectLegalActionForQuote(current, decline),
        sourceId,
        fort,
        agendaId,
        actions,
        budget,
        depth + 1,
        strengthAdjustment,
        optionalLicenseSource,
        allowNonterminalSteal,
      );
    }
    const steal = offered.find(
      (a) => a.type === "steal_agenda" && a.source === agendaId,
    );
    if (!steal) return;
    const finish = projectLegalActionForQuote(current, steal);
    if (
      (finish.winner === "runner" ||
        (allowNonterminalSteal && !finish.winner)) &&
      finish.runner.scoreArea.includes(agendaId) &&
      !installationQuotePrivateBoundaryCrossed(current, finish, sourceId)
    )
      return finish.runner.credits;
    return;
  }
  if (optionalLicenseSource) {
    const licenseBreak = offered.find(
      (a) =>
        a.type === "trigger_ability" &&
        a.source === optionalLicenseSource &&
        a.payload?.runnerAbility === "license_break_encounter",
    );
    if (licenseBreak) {
      const projected = projectLegalActionForQuote(current, licenseBreak);
      const won = witnessKnownAgendaVictory(
        paid,
        projected,
        sourceId,
        fort,
        agendaId,
        actions,
        budget,
        depth + 1,
        strengthAdjustment,
        undefined,
        allowNonterminalSteal,
      );
      if (won !== undefined) return won;
    }
  }
  if (strengthAdjustment) {
    // This setup certificate only searches deterministic free breaks.
    // Other exact routes can still be assessed after the card is installed.
    const freeBreaks = offered
      .filter(
        (a) =>
          a.type === "break_subroutine" &&
          a.costs.every((cost) =>
            Object.values(cost).every((value) => value === 0),
          ),
      )
      .slice(0, 4);
    for (const edge of freeBreaks) {
      const next = projectLegalActionForQuote(current, edge);
      const result = witnessKnownAgendaVictory(
        paid,
        next,
        sourceId,
        fort,
        agendaId,
        actions,
        budget,
        depth + 1,
        strengthAdjustment,
        optionalLicenseSource,
        allowNonterminalSteal,
      );
      if (result !== undefined) return result;
    }
  }
  const continuations = offered.filter(
    (a) => a.type === "continue_run" || a.type === "access_card",
  );
  if (continuations.length !== 1) return;
  const next = projectLegalActionForQuote(current, continuations[0]!);
  return witnessKnownAgendaVictory(
    paid,
    next,
    sourceId,
    fort,
    agendaId,
    actions,
    budget,
    depth + 1,
    strengthAdjustment,
    optionalLicenseSource,
    allowNonterminalSteal,
  );
}
