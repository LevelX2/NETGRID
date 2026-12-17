import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";

type FortModifier = NonNullable<
  GameState["temporaryFortIceStrengthModifiersUntilEndOfTurn"]
>[number];

function turnSerial(state: GameState): number {
  return Math.max(0, Math.floor(state.turnSerial ?? 0));
}

/** Fort scope is live. The modifier is not a counter on any particular ICE. */
export function currentTemporaryFortIceStrengthModifiers(
  state: GameState,
  serverId: ServerId,
): readonly FortModifier[] {
  return (state.temporaryFortIceStrengthModifiersUntilEndOfTurn ?? []).filter(
    (modifier) =>
      modifier.turnSerial === turnSerial(state) &&
      modifier.serverId === serverId,
  );
}

export function temporaryFortIceStrengthDelta(
  state: GameState,
  iceId: CardInstanceId,
): number {
  const ice = state.cardInstances[iceId];
  if (ice?.zone.side !== "corp" || ice.zone.zone !== "serverIce") return 0;
  const target = ice.zone.serverId;
  if (
    !target ||
    !state.corp.servers.some(
      (server) => server.id === target && server.ice.includes(iceId),
    )
  )
    return 0;
  return currentTemporaryFortIceStrengthModifiers(state, target).reduce(
    (delta, modifier) => delta - modifier.amount,
    0,
  );
}

export function applySuccessfulRunFortIceStrengthReduction(
  state: GameState,
  action?: LegalAction,
): void {
  const run = state.run;
  const target = run?.successfulRunFortIceStrengthReduction;
  const sourceId = run?.successfulRunSourceCardId;
  const sourceDefinitionId = run?.successfulRunSourceDefinitionId;
  const source = sourceId ? state.cardInstances[sourceId] : undefined;
  if (
    !run ||
    !target ||
    !sourceId ||
    !sourceDefinitionId ||
    source?.definitionId !== sourceDefinitionId ||
    source.owner !== "runner" ||
    run.successfulRunEffectTargetServerId !== run.attackedServerId ||
    !Number.isSafeInteger(target.amount) ||
    target.amount <= 0 ||
    !state.corp.servers.some((server) => server.id === target.serverId)
  )
    throw Error("successful_run_fort_ice_strength_binding_invalid");
  (state.temporaryFortIceStrengthModifiersUntilEndOfTurn ??= []).push({
    ...target,
    sourceDefinitionId,
    sourceCardInstanceId: sourceId,
    turnSerial: turnSerial(state),
  });
  if (action)
    action.payload = {
      ...action.payload,
      serverId: run.attackedServerId,
      fortIceStrengthTurnSourceDefinitionId: sourceDefinitionId,
      fortIceStrengthTurnTargetServerId: target.serverId,
      fortIceStrengthTurnAmount: target.amount,
      fortIceStrengthTurnTotal: currentTemporaryFortIceStrengthModifiers(
        state,
        target.serverId,
      ).reduce((total, modifier) => total + modifier.amount, 0),
    };
}

export function expireTemporaryFortIceStrength(
  state: GameState,
  action: LegalAction,
): void {
  const modifiers = state.temporaryFortIceStrengthModifiersUntilEndOfTurn;
  if (!modifiers?.length) return;
  delete state.temporaryFortIceStrengthModifiersUntilEndOfTurn;
  action.payload = { ...action.payload, fortIceStrengthTurnExpired: true };
}
