import type { CardInstanceId, GameState } from "@netgrid/shared";

/** Encounter pumps and external support share the same transient strength. */
export function addEncounterBreakerStrength(
  state: GameState,
  breakerId: CardInstanceId,
  amount: number,
): void {
  const card = state.cardInstances[breakerId];
  if (!card || !Number.isSafeInteger(amount))
    throw Error("encounter_breaker_strength_invalid");
  card.strengthModifier += amount;
}

export function runRemainderStrengthBonusForBreaker(
  run: GameState["run"],
  breakerId: CardInstanceId,
): number {
  if (!run) return 0;
  return (
    (run.breakerState?.strengthModifiersByBreakerInstanceId[breakerId] ?? [])
      .filter((modifier) => modifier.duration === "current_run")
      .reduce((sum, modifier) => sum + modifier.amount, 0) +
    (run.remainderStrengthBonusByBreaker?.[breakerId] ?? 0)
  );
}

export type TemporaryBreakerStrengthModifier = NonNullable<
  GameState["temporaryBreakerStrengthModifiersUntilEndOfTurn"]
>[number];

/** Strength belongs to the departed installation, not a future reuse of its ID. */
export function clearDepartedBreakerStrength(
  state: GameState,
  cardId: CardInstanceId,
): void {
  const instance = state.cardInstances[cardId];
  if (!instance) throw new Error(`CardInstance fehlt: ${cardId}`);
  state.cardInstances[cardId] = { ...instance, strengthModifier: 0 };
  if (state.temporaryBreakerStrengthModifiersUntilEndOfTurn) {
    const remaining =
      state.temporaryBreakerStrengthModifiersUntilEndOfTurn.filter(
        (modifier) => modifier.targetBreakerId !== cardId,
      );
    if (remaining.length)
      state.temporaryBreakerStrengthModifiersUntilEndOfTurn = remaining;
    else delete state.temporaryBreakerStrengthModifiersUntilEndOfTurn;
  }
  const run = state.run;
  if (!run) return;
  if (run.breakerState) {
    delete run.breakerState.strengthModifiersByBreakerInstanceId[cardId];
    delete run.breakerState.brokenSubroutineCountByBreakerInstanceId[cardId];
  }
  if (run.runEndCounterAwardBreakerIds)
    run.runEndCounterAwardBreakerIds = run.runEndCounterAwardBreakerIds.filter(
      (id) => id !== cardId,
    );
  if (run.remainderStrengthBonusByBreaker)
    delete run.remainderStrengthBonusByBreaker[cardId];
  if (run.runStartRandomStrengthByBreaker)
    delete run.runStartRandomStrengthByBreaker[cardId];
  if (run.runStartRandomStrengthSourceCardId === cardId) {
    delete run.runStartRandomStrengthSourceCardId;
    delete run.runStartRandomStrength;
  }
}

function currentTurnSerial(state: GameState): number {
  return Math.max(0, Math.floor(state.turnSerial ?? 0));
}

export function currentTemporaryBreakerStrengthModifiers(
  state: GameState,
): TemporaryBreakerStrengthModifier[] {
  const turnSerial = currentTurnSerial(state);
  return (state.temporaryBreakerStrengthModifiersUntilEndOfTurn ?? []).filter(
    (modifier) => modifier.turnSerial === turnSerial,
  );
}

export function temporaryBreakerStrengthBonusUntilEndOfTurn(
  state: GameState,
  breakerId: CardInstanceId,
): number {
  return currentTemporaryBreakerStrengthModifiers(state)
    .filter((modifier) => modifier.targetBreakerId === breakerId)
    .reduce((sum, modifier) => sum + modifier.amount, 0);
}

export function addTemporaryBreakerStrengthModifierUntilEndOfTurn(
  state: GameState,
  input: {
    sourceCardInstanceId: CardInstanceId;
    targetBreakerId: CardInstanceId;
    amount: number;
  },
): number {
  if (!Number.isInteger(input.amount) || input.amount === 0)
    throw new Error(
      "Turn-Icebreaker-Stärkemodifikator muss eine Ganzzahl ungleich null sein.",
    );
  const source = state.cardInstances[input.sourceCardInstanceId];
  if (!source) throw new Error("Turn-Icebreaker-Stärkequelle fehlt.");
  if (!state.cardInstances[input.targetBreakerId])
    throw new Error("Turn-Icebreaker-Stärkeziel fehlt.");

  const turnSerial = currentTurnSerial(state);
  const modifiers = [
    ...(state.temporaryBreakerStrengthModifiersUntilEndOfTurn ?? []),
  ];
  const existingIndex = modifiers.findIndex(
    (modifier) =>
      modifier.sourceCardInstanceId === input.sourceCardInstanceId &&
      modifier.targetBreakerId === input.targetBreakerId &&
      modifier.turnSerial === turnSerial,
  );
  const nextModifier: TemporaryBreakerStrengthModifier = {
    sourceCardInstanceId: input.sourceCardInstanceId,
    sourceDefinitionId: source.definitionId,
    targetBreakerId: input.targetBreakerId,
    amount:
      (existingIndex >= 0 ? modifiers[existingIndex]!.amount : 0) +
      input.amount,
    turnSerial,
    expires: "turn_end",
  };
  if (existingIndex >= 0) modifiers[existingIndex] = nextModifier;
  else modifiers.push(nextModifier);
  state.temporaryBreakerStrengthModifiersUntilEndOfTurn = modifiers;
  return temporaryBreakerStrengthBonusUntilEndOfTurn(
    state,
    input.targetBreakerId,
  );
}
