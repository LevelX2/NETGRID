import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CardDefinitionId,
  VisibleCard,
  RunnerRunContinuationBoard,
} from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";

export type InstalledMemorySurplusQuote = Readonly<{
  stateVersion: number;
  targetInstanceId: string;
  memoryLimitAfterRemoval: number;
  wholeOwnDeckProgramMemory: number;
}>;

/** A finite installation-only pool cannot replenish after it is emptied.
 * Other hooks, passive functions and counters retain their own value. */
export function depletedFiniteCreditHardware(card: VisibleCard): boolean {
  const engine =
    card.definitionId && planningCardByDefinitionId(card.definitionId)?.engine;
  return Boolean(
    engine &&
    card.type === "hardware" &&
    engine.restrictedHostedCreditSource?.availability === "runner_installed" &&
    engine.restrictedHostedCreditSource.onEmpty === "retain" &&
    !engine.restrictedHostedCreditSource.refresh &&
    Object.values(card.counters ?? {}).every((n) => n === 0) &&
    Object.keys(engine.lifecycle ?? {}).every((k) => k === "on_install") &&
    engine.lifecycle?.on_install?.length &&
    engine.lifecycle.on_install.every((e) => e.kind === "add_hosted_credits") &&
    !engine.characteristics.recurringCredits &&
    !engine.characteristics.maxHandSizeBonus &&
    !engine.characteristics.baseLink,
  );
}

/** A marginal capacity value, not an assertion that hardware has no function. */
export function installedMemorySurplusQuote(
  input: AiDecisionInput,
  card: VisibleCard,
  after?: RunnerRunContinuationBoard,
): InstalledMemorySurplusQuote | undefined {
  const deck = (input as AiDecisionInputWithDeckCapabilities).ownDeckSnapshot;
  const own = input.playerView.own;
  const rig = own.rig ?? [];
  if (
    input.side !== "runner" ||
    !deck ||
    !("immutable" in deck) ||
    deck.immutable !== true ||
    deck.side !== "runner" ||
    !card.known ||
    !card.definitionId ||
    card.type !== "hardware" ||
    !rig.some((entry) => entry.instanceId === card.instanceId) ||
    card.owner !== "runner" ||
    card.controller !== "runner" ||
    !Number.isSafeInteger(own.memoryLimit) ||
    !Number.isSafeInteger(own.memoryUsed) ||
    (!after &&
      (!Number.isSafeInteger(card.memoryLimitBonus) ||
        card.memoryLimitBonus! <= 0)) ||
    Object.values(card.counters ?? {}).some((count) => count !== 0) ||
    (card.lifecycleMarkers?.length ?? 0) !== 0 ||
    rig.some((entry) => entry.hostedOn === card.instanceId)
  )
    return undefined;

  const canonical = planningCardByDefinitionId(card.definitionId);
  const engine = canonical?.engine;
  const modifier = engine?.modifiers?.[0];
  // Additional abilities, hooks or modifiers retain their own value. A role
  // annotation such as build_rig does not add an effect to a pure MU provider.
  if (
    !engine ||
    Object.keys(engine).some(
      (key) =>
        ![
          "schemaVersion",
          "characteristics",
          "modifiers",
          ...(after && depletedFiniteCreditHardware(card)
            ? ["lifecycle", "restrictedHostedCreditSource"]
            : []),
        ].includes(key),
    ) ||
    !(
      (engine.modifiers?.length === 1 &&
        modifier?.kind === "memory_units" &&
        modifier.operation === "increase" &&
        modifier.amount === card.memoryLimitBonus &&
        modifier.activeWhile === "installed" &&
        modifier.sourceZone === "runner_installed" &&
        modifier.side === "runner" &&
        modifier.visibility === "public") ||
      (after && depletedFiniteCreditHardware(card) && !engine.modifiers?.length)
    )
  )
    return undefined;

  const programs = new Map<
    CardDefinitionId,
    { quantity: number; memory: number }
  >();
  const seen = new Set<CardDefinitionId>();
  let wholeOwnDeckProgramMemory = 0;
  for (const entry of deck.cards) {
    const definition = planningCardByDefinitionId(entry.cardId);
    if (
      !definition ||
      definition.side !== "runner" ||
      seen.has(entry.cardId) ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity <= 0
    )
      return undefined;
    seen.add(entry.cardId);
    if (definition.cardType !== "program") continue;
    const memory = definition.engine.characteristics.numeric.memoryCost;
    if (!Number.isSafeInteger(memory) || memory! < 0) return undefined;
    programs.set(entry.cardId, { quantity: entry.quantity, memory: memory! });
    wholeOwnDeckProgramMemory += entry.quantity * memory!;
  }
  if (
    !seen.has(card.definitionId) ||
    !Number.isSafeInteger(wholeOwnDeckProgramMemory)
  )
    return undefined;
  const installedCounts = new Map<CardDefinitionId, number>();
  for (const program of rig.filter((entry) => entry.type === "program")) {
    const bound = program.definitionId
      ? programs.get(program.definitionId)
      : undefined;
    if (
      !program.known ||
      !program.definitionId ||
      program.owner !== "runner" ||
      program.controller !== "runner" ||
      !bound ||
      program.memoryCost !== bound.memory
    )
      return undefined;
    const count = (installedCounts.get(program.definitionId) ?? 0) + 1;
    if (count > bound.quantity) return undefined;
    installedCounts.set(program.definitionId, count);
  }
  const memoryLimitAfterRemoval = after
    ? after.own.memoryLimit!
    : own.memoryLimit! - card.memoryLimitBonus!;
  // Only for a native, fully projected sale of a depleted one-shot pool.
  // Reserve actual occupied MU plus distinct upcoming programs, including
  // set-aside reinstalls. Deck copies are alternatives, not simultaneous needs.
  let required = wholeOwnDeckProgramMemory;
  if (after && depletedFiniteCreditHardware(card)) {
    if (
      card.hostedOn ||
      card.maintenance ||
      after.own.memoryUsed !== own.memoryUsed ||
      !Number.isSafeInteger(memoryLimitAfterRemoval)
    )
      return undefined;
    required = own.memoryUsed!;
    const reserved = new Set(installedCounts.keys());
    for (const pending of [
      ...(input.playerView.specialZones?.setAside ?? []),
      ...own.gripOrHq,
    ]) {
      if (pending.owner !== "runner" || pending.type !== "program") continue;
      const id = pending.definitionId;
      if (!pending.known || !id || !programs.has(id)) return undefined;
      if (pending.programReserve || !reserved.has(id))
        required += programs.get(id)!.memory;
      reserved.add(id);
    }
  }
  if (
    own.memoryUsed! < 0 ||
    own.memoryUsed! > wholeOwnDeckProgramMemory ||
    memoryLimitAfterRemoval < required
  )
    return undefined;
  return {
    stateVersion: input.playerView.stateVersion,
    targetInstanceId: card.instanceId,
    memoryLimitAfterRemoval,
    wholeOwnDeckProgramMemory,
  };
}
