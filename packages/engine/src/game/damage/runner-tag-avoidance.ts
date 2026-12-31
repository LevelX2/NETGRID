import type {
  GameState,
  ImminentEvent,
  LegalAction,
  ResolvedGameEffect,
  RunnerTagAvoidanceGrant,
  RunnerTagAvoidanceSource,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { tagContinuationCause } from "./damage-event-resolution";

function boundSource(state: GameState, source: RunnerTagAvoidanceSource) {
  const instance = state.cardInstances[source.sourceCardInstanceId];
  const ability = engineCardByDefinitionId(
    source.sourceDefinitionId,
  )?.engine.abilities?.find(
    (a) => a.capabilityKey === source.sourceCapabilityKey,
  );
  const effect = ability?.effects[source.effectIndex];
  if (
    !instance ||
    instance.definitionId !== source.sourceDefinitionId ||
    (source.controller !== "corp" && source.controller !== "runner") ||
    (ability?.kind === "on_play" &&
      CARD_DEFINITIONS_BY_ID[source.sourceDefinitionId]?.side !==
        source.controller) ||
    (ability?.kind === "activated" &&
      ((ability.timing.startsWith("corp_") && source.controller !== "corp") ||
        (ability.timing.startsWith("runner_") &&
          source.controller !== "runner"))) ||
    !Number.isSafeInteger(source.effectIndex) ||
    source.effectIndex < 0 ||
    effect?.kind !== "avoid_next_tag" ||
    effect.amount !== 1 ||
    effect.recipient !== "runner" ||
    effect.visibility !== "public"
  )
    throw Error("runner_tag_avoidance_source_unbound");
  return instance;
}

function grantKey(grant: RunnerTagAvoidanceGrant): string {
  return `tag_avoidance:${grant.grantedAtStateVersion}:${grant.ordinal}`;
}

/** One owner and no historical scalar fallback. Content validation is limited
 * to this small stock, not a scan of GameState. */
function currentStock(state: GameState) {
  const legacy: unknown = Reflect.get(state, "runnerTagAvoidanceCredits");
  if (legacy !== undefined && legacy !== 0)
    throw Error("runner_tag_avoidance_legacy_stock_unbound");
  const stock = state.runnerTagAvoidance;
  if (stock === undefined) return;
  if (
    !stock ||
    !Number.isSafeInteger(stock.lastGrantOrdinal) ||
    stock.lastGrantOrdinal < 1 ||
    !Array.isArray(stock.grants)
  )
    throw Error("runner_tag_avoidance_stock_invalid");
  let previousVersion = -1;
  for (const [index, grant] of stock.grants.entries()) {
    if (
      !grant ||
      !Number.isSafeInteger(grant.ordinal) ||
      grant.ordinal < 1 ||
      grant.ordinal !==
        stock.lastGrantOrdinal - stock.grants.length + index + 1 ||
      !Number.isSafeInteger(grant.grantedAtStateVersion) ||
      grant.grantedAtStateVersion < previousVersion ||
      grant.grantedAtStateVersion < 0 ||
      grant.grantedAtStateVersion > state.stateVersion
    )
      throw Error("runner_tag_avoidance_grant_unbound");
    boundSource(state, grant);
    previousVersion = grant.grantedAtStateVersion;
  }
  return stock;
}

/** Read-only quotes use the stock derived by the mutation owner. */
export function runnerTagAvoidanceRemaining(state: GameState): number {
  return state.runnerTagAvoidance?.grants.length ?? 0;
}

/** Bind once before a possible payment. Only this synchronous tag transition
 * may consume the validated stock; no historical scalar or second snapshot. */
export function bindRunnerTagAvoidanceStock(state: GameState) {
  return { state, stock: currentStock(state) } as const;
}

export function grantRunnerTagAvoidance(
  state: GameState,
  amount: 1,
  source: RunnerTagAvoidanceSource,
) {
  const stock = currentStock(state);
  const instance = boundSource(state, source);
  if (instance.controller !== source.controller || amount !== 1)
    throw Error("runner_tag_avoidance_grant_source_stale");
  const ordinal = (stock?.lastGrantOrdinal ?? 0) + 1;
  if (!Number.isSafeInteger(ordinal))
    throw Error("runner_tag_avoidance_grant_ordinal_invalid");
  const grant: RunnerTagAvoidanceGrant = {
    ...source,
    grantedAtStateVersion: state.stateVersion,
    ordinal,
  };
  state.runnerTagAvoidance = {
    lastGrantOrdinal: ordinal,
    grants: [...(stock?.grants ?? []), grant],
  };
  const remaining = state.runnerTagAvoidance.grants.length;
  const grantId = grantKey(grant);
  const receipt: ResolvedGameEffect = {
    effectId: `${grantId}:granted`,
    kind: "tag_prevention",
    visibility: "public",
    side: "runner",
    reason: "tag_avoidance_grant",
    sourceDefinitionId: source.sourceDefinitionId,
    amount,
    tagPrevention: { kind: "one_shot_granted", grantId, remaining },
  };
  return {
    amount,
    publicPayload: { avoidNextTag: true, tagAvoidanceCreditsAfter: remaining },
    receipt,
  };
}

/** A numeric or opaque source text alone is never a public cause. */
function publicCause(state: GameState, event: ImminentEvent) {
  const continuation = tagContinuationCause(state, event);
  if (continuation !== undefined) return continuation;
  const disclosed = event.payload.eventModificationCauseDefinitionId;
  if (disclosed === undefined) return undefined;
  const bound = event.source.instanceId
    ? state.cardInstances[event.source.instanceId]
    : undefined;
  if (
    event.source.kind !== "card" ||
    event.source.definitionId !== disclosed ||
    !bound ||
    bound.definitionId !== disclosed
  )
    throw Error("runner_tag_avoidance_cause_unbound");
  return bound.definitionId;
}

/** Consume one FIFO grant per still incoming tag, never one per packet.
 * Every actual unit has its own existing public receipt and remaining count. */
export function consumeRunnerTagAvoidance(
  binding: ReturnType<typeof bindRunnerTagAvoidanceStock>,
  action: LegalAction,
  event: ImminentEvent,
): number {
  const { state, stock } = binding;
  const amount = event.payload.amount;
  if (state.runnerTagAvoidance !== stock || event.eventType !== "add_tag" ||
      event.affectedSide !== "runner" || typeof amount !== "number" ||
      !Number.isSafeInteger(amount) || amount < 0)
    throw Error("runner_tag_avoidance_consumption_unbound");
  if (!stock || !amount) return 0;
  const count = Math.min(amount, stock.grants.length);
  if (!count) return 0;
  const cause = publicCause(state, event);
  const grants = stock.grants.splice(0, count);
  const remaining = stock.grants.length;
  for (const [index, grant] of grants.entries()) {
    const grantId = grantKey(grant);
    (action.resolvedEffects ??= []).push({
      effectId: `${grantId}:consumed`,
      kind: "tag_prevention",
      visibility: "public",
      side: "runner",
      reason: "tag_avoidance_consumed",
      ...(cause !== undefined ? { sourceDefinitionId: cause } : {}),
      amount: 1,
      tagPrevention: {
        kind: "one_shot_consumed",
        grantId,
        shieldDefinitionId: grant.sourceDefinitionId,
        remaining: remaining + count - index - 1,
      },
    });
  }
  action.payload = { ...action.payload, tagAvoidanceCreditsAfter: remaining };
  return count;
}
