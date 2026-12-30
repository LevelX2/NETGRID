import type { ChronicleOutputContext } from "../mechanics/chronicle-output-context";

import { refillBasicAdvanceCreditBank } from "../mechanics/corp-development";
import type {
  CardCreditGainContinuation,
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { recordRunnerInstallation } from "../mechanics/runner-installation-history";
import { executeCardImplementationEffects } from "./effect-interpreter";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import type { RuntimeEffectCollector } from "./card-implementation-runtime-core-deps";
import type { CardEffectImplementation } from "./definition-types";

export type ImmediateLifecycle =
  | "on_rez"
  | "on_install"
  | "on_score"
  | "on_leave_play";

export function cardImplementationLifecycleEffects(
  definition: CardDefinition,
  lifecycle: ImmediateLifecycle,
): readonly CardEffectImplementation[] {
  return (
    cardImplementationForDefinitionId(definition.id)?.lifecycle?.[lifecycle] ??
    []
  );
}

export function lifecycleReason(
  lifecycle: ImmediateLifecycle,
): string | undefined {
  return lifecycle === "on_leave_play" ? "source_left_play" : undefined;
}

/**
 * Dispatches immediate lifecycle effects such as on_rez, on_install, and
 * on_score for one source card.
 *
 * These hooks are intentionally narrow lifecycle entry points, not a general
 * trigger registry. Callers choose the timing and source; this helper only
 * executes the declared effects for the current source.
 */
export function executeCardImplementationLifecycleEffects(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction | undefined,
  definition: CardDefinition,
  cardId: CardInstanceId,
  lifecycle: ImmediateLifecycle,
  effectCollector?: RuntimeEffectCollector,
  continuation?: Extract<
    CardCreditGainContinuation,
    { kind: "card_effect_immediate_lifecycle" }
  >,
  output?: ChronicleOutputContext,
): void {
  if (lifecycle === "on_rez" && !continuation) {
    const refill = refillBasicAdvanceCreditBank(state, cardId);
    if (refill && legalAction)
      (legalAction.resolvedEffects ??= []).push({
        effectId: `advance-credit-bank-rez:${legalAction.actionId}:${cardId}`,
        kind: "counter_change",
        visibility: "public",
        side: "corp",
        counterType: "bit",
        ...refill,
        sourceDefinitionId: definition.id,
        sourceCardInstanceId: cardId,
      });
  }
  if (lifecycle === "on_install" && !continuation)
    recordRunnerInstallation(state, cardId, definition);
  if (!continuation && state.cardInstances[cardId]?.maintenance) return;
  if (lifecycle === "on_rez" && !continuation && legalAction)
    deps.startCorpArchivesIceHostRez?.(state, cardId, legalAction);
  const effects = cardImplementationLifecycleEffects(definition, lifecycle);
  if (effects.length === 0) return;
  if (
    lifecycle === "on_install" &&
    effects.some((effect) => effect.kind === "make_run")
  ) {
    const [run] = effects;
    if (
      effects.length !== 1 ||
      !run ||
      run.kind !== "make_run" ||
      run.visibility !== "public" ||
      run.target.kind !== "chosen_server" ||
      Object.keys(run).length !== 3 ||
      Object.keys(run.target).length !== 1
    )
      throw Error("required_install_run_requires_plain_public_chosen_server");
    if (!deps.queueRequiredInstallRun)
      throw Error("required_install_run_runtime_missing");
    deps.queueRequiredInstallRun(state, cardId, definition.id, legalAction);
    if (!legalAction || legalAction.type !== "install_card") {
      const published = [
        {
          effectId: `required_install_run:${cardId}:${state.stateVersion + 1}`,
          kind: "required_install_run_pending",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
        },
      ] satisfies RuntimeEffectCollector;
      if (effectCollector) effectCollector.push(...published);
      else if (legalAction)
        deps.appendResolvedEffectsToPayload(legalAction, published);
    }
    return;
  }
  const reason = lifecycleReason(lifecycle);
  const startEffectIndex = continuation?.nextEffectIndex ?? 0;
  const result = executeCardImplementationEffects(
    state,
    {
      sourceCardId: cardId,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      ...(typeof legalAction?.payload?.targetCardId === "string"
        ? { targetCardId: legalAction.payload.targetCardId as CardInstanceId }
        : {}),
      xValue: Math.floor(Number(legalAction?.payload?.xValue ?? 0)),
      targetRezCost: Math.floor(
        Number(legalAction?.payload?.targetRezCost ?? 0),
      ),
      controller: deps.mustInstance(state.cardInstances, cardId).controller,
      effectIndexOffset: startEffectIndex,
      creditGainOrdinalOffset: continuation?.creditGainOrdinal ?? 0,
      isEffectSuspended: () => Boolean(state.pendingCorpCreditGainReplacement),
      gainCredits: (side, amount, gainOrdinal, kind) =>
        deps.gainCredits(state, {
          side,
          amount,
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          gainOrdinal,
          kind,
          reason: reason ?? "card_lifecycle",
        }),
      grantSourceBoundActions: (side, amount) =>
        deps.grantSourceBoundActions(state, {
          side,
          sourceCardInstanceId: cardId,
          sourceDefinitionId: definition.id,
          amount,
        }),
      damageRunner: (damageType, amount) => {
        if (!legalAction) throw new Error("lifecycle_damage_action_missing");
        return deps.damageRunner(
          state,
          legalAction,
          definition.id,
          damageType,
          amount,
          deps.mustInstance(state.cardInstances, cardId).controller,
          cardId,
        );
      },
      unpreventableDamageRunner: (damageType, amount) => {
        if (!legalAction) throw new Error("lifecycle_damage_action_missing");
        return deps.unpreventableDamageRunner(
          state,
          legalAction,
          definition.id,
          damageType,
          amount,
        );
      },
      startLookTopStackTakeMatching: (
        count,
        allowedTypes,
        costPerTaken,
        revealTakenToCorp,
        shuffleRemainder,
        maxTaken,
        effectIndex,
      ) => {
        if (lifecycle !== "on_install") throw Error("stack_inspection_lifecycle_unsupported");
        return deps.startLookTopStackTakeMatchingChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          count,
          allowedTypes,
          costPerTaken,
          revealTakenToCorp,
          shuffleRemainder,
          maxTaken,
          { kind: "on_install", effectIndex },
          output,
        );
      },
      addHostedCredits: (sourceCardId, amount) =>
        deps.addHostedCredits(state, sourceCardId, amount),
      addCountersToSource: (sourceCardId, counterType, amount) =>
        deps.addCountersToSource(state, sourceCardId, counterType, amount),
      takeHostedCredits: (sourceCardId, side, amount) =>
        deps.takeHostedCredits(state, sourceCardId, side, amount),
      trashSourceWhenEmpty: (sourceCardId) =>
        deps.trashSourceWhenEmpty(state, sourceCardId),
      trashSource: (sourceCardId) =>
        deps.trashSource(state, sourceCardId, legalAction),
      shuffleSourceIntoCorpRd: (sourceCardId) =>
        deps.shuffleSourceIntoCorpRd(state, sourceCardId, definition.id),
      trashCorpInstalledCardsInSourceServer: (sourceCardId) =>
        deps.trashCorpInstalledCardsInSourceServer(
          state,
          legalAction,
          sourceCardId,
          definition.id,
        ),
      replaceFortCardsFromHq: () => {
        if (!legalAction)
          throw new Error("Source-fort replacement braucht eine LegalAction.");
        return deps.replaceFortCardsFromHq(
          state,
          legalAction,
          cardId,
          definition.id,
        );
      },
      ...(reason ? { reason } : {}),
    },
    effects.slice(startEffectIndex),
  );
  effectCollector?.push(...result.resolvedEffects);
  if (!legalAction) {
    // Automatic installations publish through the enclosing turn's effect
    // collector; they have no direct player action to carry a public payload.
    if (
      result.publicPayload.hiddenZoneAction ===
      "p3_37_look_top_stack_take_matching"
    ) {
      const amount = result.publicPayload.privateLookCount;
      if (!effectCollector || typeof amount !== "number")
        throw new Error("automatic_stack_inspection_public_result_missing");
      effectCollector.push({
        effectId: `stack_inspection:${cardId}:${state.stateVersion + 1}`,
        kind: "look_top_stack_take_matching",
        visibility: "public",
        side: "runner",
        amount,
        sourceDefinitionId: definition.id,
      });
    }
    return;
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: definition.id,
    ...result.publicPayload,
  };
  if (!effectCollector)
    deps.appendResolvedEffectsToPayload(legalAction, result.resolvedEffects);
  if (
    result.suspendedAtEffectIndex !== undefined &&
    state.pendingCorpCreditGainReplacement &&
    result.suspendedAtEffectIndex + 1 < effects.length
  )
    state.pendingCorpCreditGainReplacement.continuation = {
      kind: "card_effect_immediate_lifecycle",
      sourceCardId: cardId,
      sourceDefinitionId: definition.id,
      lifecycle,
      nextEffectIndex: result.suspendedAtEffectIndex + 1,
      creditGainOrdinal: result.creditGainOrdinal,
    };
}

export function resumeCardImplementationLifecycleAfterCreditGain(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation: Extract<
    CardCreditGainContinuation,
    { kind: "card_effect_immediate_lifecycle" }
  >,
  output?: ChronicleOutputContext,
): void {
  if (state.pendingChoice || state.pendingCorpCreditGainReplacement)
    throw new Error("Der Credit-Gain ist noch nicht abgeschlossen.");
  const definition = deps.definitionFor(state, continuation.sourceCardId);
  if (definition.id !== continuation.sourceDefinitionId)
    throw new Error("Die Lifecycle-Credit-Quelle ist veraltet.");
  executeCardImplementationLifecycleEffects(
    deps,
    state,
    legalAction,
    definition,
    continuation.sourceCardId,
    continuation.lifecycle,
    undefined,
    continuation,
    output,
  );
}
