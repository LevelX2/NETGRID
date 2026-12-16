import type {
  CardDefinition,
  CardDefinitionId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { applyCreditGain } from "../economy/credit-gain";
import { cloneGameStateForAction } from "../apply-action-state";

export function installedAgendaStealDeclineSource(
  state: GameState,
): CardDefinitionId | undefined {
  for (const id of state.runner.rig.hardware) {
    const source = state.cardInstances[id];
    if (
      source?.owner === "runner" &&
      source.controller === "runner" &&
      source.zone.side === "runner" &&
      source.zone.zone === "rig" &&
      source.faceup &&
      cardImplementationForDefinitionId(source.definitionId)
        ?.runnerAgendaStealOptional?.kind ===
        "allow_runner_to_decline_agenda_steal"
    )
      return source.definitionId;
  }
}

export function agendaAccessDeclineReward(
  definition: CardDefinition,
): number | undefined {
  if (definition.type !== "agenda") return undefined;
  const steps =
    cardImplementationForDefinitionId(definition.id)?.accessEffects?.flatMap(
      (effect) =>
        effect.effects.filter(
          (step) => step.kind === "allow_agenda_decline_for_credits",
        ),
    ) ?? [];
  if (steps.length === 0) return undefined;
  const amount = steps[0]?.amount;
  if (steps.length !== 1 || !Number.isSafeInteger(amount) || amount! <= 0)
    throw Error("agenda_access_decline_reward_invalid");
  return amount;
}

export function agendaAccessDeclinePayload(
  state: GameState,
  definition: CardDefinition,
): NonNullable<LegalAction["payload"]> {
  const amount = agendaAccessDeclineReward(definition);
  if (amount === undefined) return {};
  const expected = applyCreditGain(cloneGameStateForAction(state), {
    side: "runner",
    baseAmount: amount,
    source: {
      kind: "access_effect",
      reason: "agenda_not_stolen",
      sourceDefinitionId: definition.id,
    },
  });
  return {
    accessAgendaDeclineDefinitionId: definition.id,
    accessAgendaDeclinePrintedCredits: amount,
    accessAgendaDeclineGainCredits: expected.creditedAmount,
  };
}

export function resolveAgendaAccessNoStealGain(
  state: GameState,
  definition: CardDefinition,
  legalAction?: LegalAction,
): void {
  const amount = agendaAccessDeclineReward(definition);
  if (amount === undefined) return;
  const gain = applyCreditGain(state, {
    side: "runner",
    baseAmount: amount,
    source: {
      kind: "access_effect",
      reason: "agenda_not_stolen",
      sourceDefinitionId: definition.id,
    },
  });
  if (!legalAction) return;
  if (
    legalAction.type === "decline_trash" &&
    (legalAction.payload?.accessAgendaDeclineDefinitionId !== definition.id ||
      legalAction.payload.accessAgendaDeclinePrintedCredits !== amount ||
      legalAction.payload.accessAgendaDeclineGainCredits !==
        gain.creditedAmount)
  )
    throw Error("agenda_access_decline_reward_quote_changed");
  legalAction.payload = {
    ...legalAction.payload,
    publicRevealDefinitionId: definition.id,
  };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    {
      effectId: `agenda-not-stolen.${state.stateVersion}.${definition.id}`,
      kind: "gain_credits",
      visibility: "public",
      side: "runner",
      amount: gain.creditedAmount,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      reason: "agenda_not_stolen",
    },
  ];
}
