import {
  isCardDefinitionId,
  isPublicResolvedGameEffectId,
  type CardDefinitionId,
  type GameEvent,
  type GameState,
  type PublicGameEvent,
  type ResolvedGameEffect,
} from "@netgrid/shared";

export type ForcedGripRevealReceipt = {
  effectId: number;
  sourceDefinitionId: CardDefinitionId;
  definitionId: CardDefinitionId;
};

// The action family identifies the reveal independently of the source's die table.
export function isForcedGripRevealEffect(
  effect: ResolvedGameEffect<string | number>,
): boolean {
  return (
    effect.kind === "gain_actions" &&
    effect.visibility === "public" &&
    effect.side === "runner" &&
    effect.reason === "start_of_turn" &&
    effect.restrictedActionFamily === "play_or_install_card" &&
    effect.dieRoll !== undefined
  );
}

// Capture on the native turn-start transition, while the actual selected
// instance is still bound to its fresh mandatory grant. The recipients get
// only its definition and the event-local public effect ordinal, never an ID
// from the opposing hand or a later installation.
export function privateForcedGripRevealReceipt(
  previous: GameState,
  state: GameState,
  effect: ResolvedGameEffect,
  effectId: number,
): ForcedGripRevealReceipt {
  const grant = state.actionEconomy?.grants?.find(
    (candidate) =>
      candidate.revealToCorpOnly === true &&
      candidate.forced === true &&
      candidate.side === "runner" &&
      candidate.restriction === "play_or_install_card" &&
      candidate.dieRoll === effect.dieRoll &&
      candidate.remaining === 1 &&
      candidate.createdAtStateVersion === previous.stateVersion &&
      candidate.sourceDefinitionId === effect.sourceDefinitionId &&
      effect.effectId ===
        `runner.start.forced_action.${candidate.sourceCardInstanceId}`,
  );
  if (!grant) throw Error("forced_grip_reveal_grant_binding_invalid");
  const target = grant.targetCardInstanceId;
  if (!target) throw Error("forced_grip_reveal_target_binding_invalid");
  const card = state.cardInstances[target];
  if (
    !card ||
    card.owner !== "runner" ||
    card.zone.side !== "runner" ||
    card.zone.zone !== "grip" ||
    !state.runner.grip.includes(target) ||
    !isCardDefinitionId(card.definitionId)
  )
    throw Error("forced_grip_reveal_target_binding_invalid");
  return {
    effectId,
    sourceDefinitionId: grant.sourceDefinitionId,
    definitionId: card.definitionId,
  };
}

// This projection never copies the journal's entire private payload. A
// receipt is admitted only alongside its corresponding public roll effect.
export function projectPrivateForcedGripReveals(
  event: Pick<
    GameEvent,
    | "eventId"
    | "stateVersionBefore"
    | "stateVersionAfter"
    | "type"
    | "privatePayload"
  >,
  side: "corp" | "runner",
  projected: PublicGameEvent,
): PublicGameEvent {
  const raw = event.privatePayload?.[side]?.forcedGripReveals;
  if (raw === undefined) return projected;
  if (
    event.eventId !== projected.eventId ||
    event.stateVersionBefore !== projected.stateVersionBefore ||
    event.stateVersionAfter !== projected.stateVersionAfter ||
    event.type !== projected.type
  )
    throw Error("forced_grip_reveal_event_binding_invalid");
  const effects = projected.publicPayload.resolvedEffects;
  if (!Array.isArray(raw) || !effects)
    throw Error("forced_grip_reveal_receipt_invalid");
  const matched = new Map<number, CardDefinitionId>();
  for (const value of raw) {
    const receipt = value as Partial<ForcedGripRevealReceipt> | undefined;
    if (
      !receipt ||
      !isPublicResolvedGameEffectId(receipt.effectId) ||
      !isCardDefinitionId(receipt.sourceDefinitionId) ||
      !isCardDefinitionId(receipt.definitionId) ||
      matched.has(receipt.effectId)
    )
      throw Error("forced_grip_reveal_receipt_invalid");
    const effect = effects.find(
      (candidate) => candidate.effectId === receipt.effectId,
    );
    if (
      !effect ||
      !isForcedGripRevealEffect(effect) ||
      effect.sourceDefinitionId !== receipt.sourceDefinitionId
    )
      throw Error("forced_grip_reveal_receipt_binding_invalid");
    matched.set(receipt.effectId, receipt.definitionId);
  }
  return {
    ...projected,
    publicPayload: {
      ...projected.publicPayload,
      resolvedEffects: effects.map((effect) => {
        const definitionId = matched.get(effect.effectId);
        return definitionId === undefined
          ? effect
          : { ...effect, knownForcedGripCardDefinitionId: definitionId };
      }),
    },
  };
}
