import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";

export function runnerAgendaSubtypeLicense(definitionId: number) {
  return engineCardByDefinitionId(definitionId)?.engine
    .runnerAgendaSubtypeLicense;
}
export function agendaSubtypeLicenseChoice(
  definitionId: number,
  selected: unknown,
) {
  const rule = runnerAgendaSubtypeLicense(definitionId);
  return rule?.choices.find((subtype) => subtype === selected);
}

export function agendaSubtypeLicenseMatches(
  agenda: CardDefinition,
  subtype: string,
): boolean {
  return (
    agenda.type === "agenda" &&
    agenda.subtypes.some(
      (s) => s.toLowerCase().replace(/[ -]+/gu, "_") === subtype,
    )
  );
}

export function runnerAgendaSubtypeBonus(
  state: GameState,
  agenda: CardDefinition,
) {
  if (agenda.type !== "agenda") return;
  for (const id of state.runner.rig.resources) {
    const instance = state.cardInstances[id];
    if (
      !instance?.faceup ||
      instance.maintenance ||
      instance.controller !== "runner"
    )
      continue;
    const rule = runnerAgendaSubtypeLicense(instance.definitionId);
    const subtype = agendaSubtypeLicenseChoice(
      instance.definitionId,
      instance.selectedSubtype,
    );
    if (rule && subtype && agendaSubtypeLicenseMatches(agenda, subtype))
      return {
        definitionId: instance.definitionId,
        subtype,
        amount: rule.bonusAgendaPoints,
      };
  }
}

export function applyAgendaSubtypeLicenseOnSteal(
  state: GameState,
  agendaId: CardInstanceId,
  action?: LegalAction,
): void {
  const agenda = state.cardInstances[agendaId];
  if (!agenda) throw Error("agenda_license_steal_target_missing");
  const bonus = runnerAgendaSubtypeBonus(state, definitionFor(state, agendaId));
  if (!bonus) return;
  agenda.counters ??= {};
  agenda.counters.agenda =
    Math.max(0, Math.floor(agenda.counters.agenda ?? 0)) + bonus.amount;
  if (action)
    action.payload = {
      ...action.payload,
      licenseAgendaBonusSourceDefinitionId: bonus.definitionId,
      licenseAgendaSubtype: bonus.subtype,
      licenseAgendaBonusAmount: bonus.amount,
    };
}
