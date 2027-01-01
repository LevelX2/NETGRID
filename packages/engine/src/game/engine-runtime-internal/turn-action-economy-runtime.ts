import { consumeRestrictedRunGrant } from "../../mechanics/restricted-run-grants";
import { rollDeterministicDie } from "../state/draw-random";
import type { RandomPurpose, RandomPurposeCode } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { unusedMandatoryRunnerRunSources } from "../../ability-engine/runner-mandatory-run-action";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ServerId,
  type Side,
} from "@netgrid/shared";
import { buildLegalAction as action } from "../turn/action-builders";
import { bindActionToGrant } from "../turn/source-bound-action";
import { runnerActionDebtPending } from "../turn/turn-basic-execution";
import { spendClick } from "../state/economy-mutation";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import {
  ensureRunnerTurnFlags,
  recordRunnerActionCapacityConsumed,
} from "../state/turn-flags-counters";
import type {
  AutomaticEffectCollector,
  RestrictedActionFamily,
} from "./runtime-shared";

type ActionEconomyGrant = NonNullable<
  NonNullable<GameState["actionEconomy"]>["grants"]
>[number];

// A granted forced click can pay a penalty. Retire its restriction with
// the same debit so it cannot be spent or forfeited a second time.
function forgoRunnerClicks(state: GameState, amount: number): void {
  if (!amount) return;
  let remaining = amount;
  for (const grant of state.actionEconomy?.grants ?? []) {
    if (
      grant.side !== "runner" ||
      !grant.forced ||
      !isTurnBoundExtraActionGrantCurrent(state, grant)
    )
      continue;
    const used = Math.min(remaining, grant.remaining);
    grant.remaining -= used;
    remaining -= used;
    if (remaining === 0) break;
  }
  if (remaining < amount) compactActionEconomy(state);
  state.runner.clicks -= amount;
}

export function applyRunnerForgoNextAction(state: GameState): void {
  if ((state.phase === "run" || state.activeSide === "runner") && consumeRestrictedRunGrant(state, () => true)) {
    recordRunnerActionCapacityConsumed(state, 1);
    return;
  }
  if (state.runner.clicks > 0) {
    forgoRunnerClicks(state, 1);
    recordRunnerActionCapacityConsumed(state, 1);
    return;
  }
  addRunnerFutureActionDebt(state, 1);
}

export function addRunnerFutureActionDebt(
  state: GameState,
  amount: number,
  source?: Readonly<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    reason?: "start_of_turn";
  }>,
): void {
  if (!Number.isInteger(amount) || amount <= 0) return;
  const flags = ensureRunnerTurnFlags(state);
  if (source)
    (flags.futureActionDebtSources ??= []).push({
      ...source,
      amount,
      precedingActions: runnerActionDebtPending(state),
    });
  flags.forgoNextActionsPending =
    Math.max(0, Math.floor(flags.forgoNextActionsPending ?? 0)) + amount;
}

export function consumeRunnerFutureActionDebt(
  state: GameState,
  effects?: AutomaticEffectCollector,
): number {
  const flags = ensureRunnerTurnFlags(state);
  let pending = runnerActionDebtPending(state);
  flags.forgoNextActionPending = false;
  if (pending <= 0) {
    flags.forgoNextActionsPending = pending;
    return 0;
  }
  const usedRunOnlySources = new Set(
    flags.runOnlyActionUsedSourceIdsThisTurn ?? [],
  );
  let consumed = 0;
  for (const sourceCardId of runnerInstalledCardIds(state).sort()) {
    if (pending <= 0 || usedRunOnlySources.has(sourceCardId)) continue;
    const implementation = cardImplementationForDefinitionId(
      definitionFor(state, sourceCardId).id,
    )?.remainingReplacementLongtail;
    if (implementation?.kind !== "run_action_spending_cap") continue;
    const sourceActions = Math.max(0, Math.floor(implementation.actionGain));
    if (sourceActions <= 0) continue;
    const sourceConsumed = Math.min(sourceActions, pending);
    if (sourceConsumed <= 0) continue;
    pending -= sourceConsumed;
    consumed += sourceConsumed;
    usedRunOnlySources.add(sourceCardId);
  }
  // The Classic forgoing-actions ruling lets purpose-restricted actions
  // fulfill mandatory action debt, without turning them into normal clicks.
  for (const sourceCardId of unusedMandatoryRunnerRunSources(state)) {
    if (pending <= 0) break;
    if (usedRunOnlySources.has(sourceCardId)) continue;
    pending -= 1;
    consumed += 1;
    usedRunOnlySources.add(sourceCardId);
  }
  flags.runOnlyActionUsedSourceIdsThisTurn = [...usedRunOnlySources].sort();
  const clicksConsumed = Math.min(state.runner.clicks, pending);
  forgoRunnerClicks(state, clicksConsumed);
  pending -= clicksConsumed;
  consumed += clicksConsumed;
  flags.forgoNextActionsPending = pending;
  recordRunnerActionCapacityConsumed(state, consumed);
  if (flags.futureActionDebtSources) {
    for (const source of flags.futureActionDebtSources) {
      const paid = Math.min(
        source.amount,
        Math.max(0, consumed - source.precedingActions),
      );
      if (paid > 0) {
        if (!effects)
          throw Error("FUTURE_ACTION_DEBT_EFFECT_COLLECTOR_MISSING");
        effects.push({
          effectId: `future-action-debt:${state.stateVersion}:${source.sourceCardInstanceId}:${effects.length}`,
          kind: "lose_actions",
          visibility: "public",
          side: "runner",
          amount: paid,
          sourceDefinitionId: source.sourceDefinitionId,
          sourceCardInstanceId: source.sourceCardInstanceId,
          sourceTitle: CARD_DEFINITIONS_BY_ID[source.sourceDefinitionId]!.title,
          reason: source.reason ?? "deferred_action_debt",
        });
      }
      source.amount -= paid;
      source.precedingActions = Math.max(0, source.precedingActions - consumed);
    }
    flags.futureActionDebtSources = flags.futureActionDebtSources.filter(
      (s) => s.amount > 0,
    );
    if (!flags.futureActionDebtSources.length)
      delete flags.futureActionDebtSources;
  }
  return consumed;
}

export function ensureActionEconomy(
  state: GameState,
): NonNullable<GameState["actionEconomy"]> {
  return (state.actionEconomy ??= {});
}

export function compactActionEconomy(state: GameState): void {
  const economy = state.actionEconomy;
  if (!economy) return;
  if (economy.grants)
    economy.grants = economy.grants.filter(
      (grant) =>
        (grant.remaining > 0 || grant.oncePerTurnPerSource === true) &&
        isTurnBoundExtraActionGrantCurrent(state, grant),
    );
  if (economy.futureGrants)
    economy.futureGrants = economy.futureGrants.filter(
      (grant) => grant.remainingTurns > 0,
    );
  if (
    economy.corpCreditForfeitDebt &&
    economy.corpCreditForfeitDebt.remaining <= 0
  )
    delete economy.corpCreditForfeitDebt;
  if (
    !economy.pendingOffer &&
    (!economy.grants || economy.grants.length === 0) &&
    (!economy.futureGrants || economy.futureGrants.length === 0) &&
    !economy.corpCreditForfeitDebt
  )
    delete state.actionEconomy;
}

export function currentTurnSerial(state: GameState): number {
  return Math.max(0, Math.floor(state.turnSerial ?? 0));
}

export function expireTurnBoundExtraActionGrants(state: GameState): void {
  const economy = state.actionEconomy;
  if (!economy?.grants) return;
  economy.grants = economy.grants.filter(
    (grant) =>
      grant.remaining > 0 && isTurnBoundExtraActionGrantCurrent(state, grant),
  );
  compactActionEconomy(state);
}

function isTurnBoundExtraActionGrantCurrent(
  state: GameState,
  grant: ActionEconomyGrant,
): boolean {
  if (grant.side !== state.activeSide) return false;
  // Corp turn-start grants already belong to this turn while mandatory draw
  // is still pending. They are only spendable through ordinary action offers.
  if (
    grant.side === "corp" &&
    state.phase !== "corp_action_phase" &&
    state.phase !== "corp_draw_phase"
  )
    return false;
  if (grant.side === "runner" && state.phase !== "runner_action_phase")
    return false;
  if (grant.createdDuringTurnSerial === undefined) return true;
  return grant.createdDuringTurnSerial === currentTurnSerial(state);
}

export function restrictedActionFamilyForRandomActionRoll(
  dieRoll: number,
): RestrictedActionFamily {
  if (dieRoll === 1) return "corp_install";
  if (dieRoll === 2 || dieRoll === 3) return "gain_credit";
  return "draw_card";
}

export function addTurnBoundExtraActionGrant(
  state: GameState,
  input: {
    side: Side;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    restriction: RestrictedActionFamily;
    forced?: boolean;
    targetServerId?: Exclude<ServerId, "new_remote">;
    targetCardInstanceId?: CardInstanceId;
    revealToCorpOnly?: boolean;
    dieRoll?: number;
    randomPurpose?: RandomPurposeCode;
  },
): void {
  const economy = ensureActionEconomy(state);
  economy.grants = [
    ...(economy.grants ?? []),
    {
      side: input.side,
      sourceCardInstanceId: input.sourceCardInstanceId,
      sourceDefinitionId: input.sourceDefinitionId,
      restriction: input.restriction,
      optional: !input.forced,
      remaining: 1,
      createdAtStateVersion: state.stateVersion,
      createdDuringTurnSerial: currentTurnSerial(state),
      ...(input.forced ? { forced: true } : {}),
      ...(input.targetServerId ? { targetServerId: input.targetServerId } : {}),
      ...(input.targetCardInstanceId
        ? { targetCardInstanceId: input.targetCardInstanceId }
        : {}),
      ...(input.revealToCorpOnly ? { revealToCorpOnly: true } : {}),
      ...(input.dieRoll ? { dieRoll: input.dieRoll } : {}),
      ...(input.randomPurpose ? { randomPurpose: input.randomPurpose } : {}),
    },
  ];
  if (input.side === "corp") state.corp.clicks += 1;
  else state.runner.clicks += 1;
}

export function grantSourceBoundActions(
  state: GameState,
  input: {
    side: Side;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
  },
): number {
  const amount = Math.max(0, Math.floor(input.amount));
  if (amount <= 0) return 0;
  const economy = ensureActionEconomy(state);
  const alreadyGranted = (economy.grants ?? []).some(
    (grant) =>
      grant.side === input.side &&
      grant.sourceCardInstanceId === input.sourceCardInstanceId &&
      grant.oncePerTurnPerSource === true &&
      isTurnBoundExtraActionGrantCurrent(state, grant),
  );
  if (alreadyGranted) return 0;
  economy.grants = [
    ...(economy.grants ?? []),
    {
      side: input.side,
      sourceCardInstanceId: input.sourceCardInstanceId,
      sourceDefinitionId: input.sourceDefinitionId,
      restriction: "any_action",
      optional: true,
      remaining: amount,
      oncePerTurnPerSource: true,
      createdAtStateVersion: state.stateVersion,
      createdDuringTurnSerial: currentTurnSerial(state),
    },
  ];
  if (input.side === "corp") state.corp.clicks += amount;
  else state.runner.clicks += amount;
  return amount;
}

// A memory choice or a bank activation can span several state versions.
// Keep the original grant private and check it before any payment or trash.
export function runnerInstallGrantBinding(
  state: GameState,
  action: LegalAction,
): ActionEconomyGrant | undefined {
  if (
    action.type !== "install_card" ||
    !action.costs.some((cost) => (cost.clicks ?? 0) > 0)
  )
    return undefined;
  const grant = restrictedExtraActionForAction(state, action);
  return grant && { ...grant };
}

export function resumeRunnerInstallGrant(
  state: GameState,
  binding: ActionEconomyGrant | undefined,
  cardId: CardInstanceId,
): ActionEconomyGrant | undefined {
  const grant = state.actionEconomy?.grants?.find(
    (candidate) =>
      candidate.side === "runner" &&
      candidate.remaining > 0 &&
      (candidate.restriction === "any_action"
        ? candidate.sourceCardInstanceId === binding?.sourceCardInstanceId
        : candidate.restriction === "play_or_install_card" &&
          candidate.targetCardInstanceId === cardId),
  );
  if (!binding && !grant) return undefined;
  if (
    !binding ||
    !grant ||
    !isTurnBoundExtraActionGrantCurrent(state, grant) ||
    grant.side !== binding.side ||
    grant.sourceCardInstanceId !== binding.sourceCardInstanceId ||
    grant.sourceDefinitionId !== binding.sourceDefinitionId ||
    grant.restriction !== binding.restriction ||
    grant.targetCardInstanceId !== binding.targetCardInstanceId ||
    grant.createdAtStateVersion !== binding.createdAtStateVersion ||
    grant.createdDuringTurnSerial !== binding.createdDuringTurnSerial ||
    grant.remaining !== binding.remaining ||
    grant.forced !== binding.forced
  )
    throw Error("runner_install_action_grant_changed");
  return grant;
}

function restrictedExtraActionForAction(
  state: GameState,
  legalAction: LegalAction,
): ActionEconomyGrant | undefined {
  return state.actionEconomy?.grants?.find(
    (grant) =>
      grant.side === legalAction.side &&
      grant.remaining > 0 &&
      actionMatchesRestrictedGrant(state, legalAction, grant) &&
      (grant.restriction !== "any_action" ||
        legalAction.payload?.sourceBoundActionGrantCardId ===
          grant.sourceCardInstanceId),
  );
}

export function consumeRestrictedExtraActionForAction(
  state: GameState,
  legalAction: LegalAction,
): void {
  const grant = restrictedExtraActionForAction(state, legalAction);
  if (grant) consumeExtraActionGrant(state, legalAction, grant);
}

export function consumeExtraActionGrant(
  state: GameState,
  legalAction: LegalAction,
  grant: ActionEconomyGrant,
): void {
  grant.remaining -= 1;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    restrictedExtraActionConsumed: true,
    restrictedExtraActionSourceDefinitionId: grant.sourceDefinitionId,
    restrictedActionFamily: grant.restriction,
    ...(grant.restriction === "any_action"
      ? { sourceBoundActionGrantConsumed: true }
      : {}),
  };
  compactActionEconomy(state);
}

function actionMatchesRestrictedGrant(
  state: GameState,
  legalAction: LegalAction,
  grant: ActionEconomyGrant,
): boolean {
  if (grant.restriction === "any_action")
    return legalAction.costs.some((cost) => (cost.clicks ?? 0) > 0);
  if (grant.restriction === "corp_install")
    return legalAction.type === "install_card";
  if (grant.restriction === "gain_credit")
    return legalAction.type === "gain_credit";
  if (grant.restriction === "draw_card")
    return legalAction.type === "draw_card";
  if (grant.restriction === "start_run") {
    if (legalAction.type !== "start_run") return false;
    return (
      !grant.targetServerId ||
      legalAction.payload?.serverId === grant.targetServerId
    );
  }
  if (grant.restriction === "start_run_remote") {
    return (
      legalAction.type === "start_run" &&
      typeof legalAction.payload?.serverId === "string" &&
      isRemoteServerId(legalAction.payload.serverId)
    );
  }
  if (grant.restriction === "play_or_install_card") {
    const target = grant.targetCardInstanceId;
    if (!target || legalAction.payload?.cardId !== target) return false;
    const definition = definitionFor(state, target);
    return definition.type === "event"
      ? legalAction.type === "play_event"
      : legalAction.type === "install_card";
  }
  return false;
}

function activeRestrictedGrantsForSide(
  state: GameState,
  side: Side,
): ActionEconomyGrant[] {
  return (state.actionEconomy?.grants ?? []).filter(
    (grant) =>
      grant.side === side &&
      grant.remaining > 0 &&
      isTurnBoundExtraActionGrantCurrent(state, grant),
  );
}

function forcedRestrictedGrantsForSide(
  state: GameState,
  side: Side,
): ActionEconomyGrant[] {
  return activeRestrictedGrantsForSide(state, side).filter(
    (grant) => grant.forced === true,
  );
}

export function filterActionsForRestrictedExtraActions(
  state: GameState,
  side: Side,
  actions: LegalAction[],
): LegalAction[] {
  const grants = activeRestrictedGrantsForSide(state, side);
  if (grants.length === 0) return actions;
  const sourceBoundGrants = grants.filter(
    (grant) => grant.restriction === "any_action",
  );
  const actionsWithSourceBoundVariants = [
    ...actions,
    ...actions.flatMap((candidate) =>
      candidate.costs.some((cost) => (cost.clicks ?? 0) > 0)
        ? sourceBoundGrants.map((grant) =>
            bindActionToGrant(
              candidate,
              grant,
              `${candidate.label} (${publicCardTitle(grant.sourceDefinitionId)}-Aktion)`,
            ),
          )
        : [],
    ),
  ];
  const restrictedGrants = grants.filter(
    (grant) => grant.restriction !== "any_action",
  );
  if (restrictedGrants.length === 0) return actionsWithSourceBoundVariants;
  const clicks = side === "corp" ? state.corp.clicks : state.runner.clicks;
  const forced = forcedRestrictedGrantsForSide(state, side).filter(
    (grant) => grant.restriction !== "any_action",
  );
  const relevant =
    forced.length > 0
      ? forced
      : clicks <= restrictedGrants.length
        ? restrictedGrants
        : [];
  if (relevant.length === 0) return actionsWithSourceBoundVariants;
  const matching = actionsWithSourceBoundVariants.filter((candidate) =>
    relevant.some((grant) =>
      actionMatchesRestrictedGrant(state, candidate, grant),
    ),
  );
  if (forced.length > 0) {
    if (matching.length > 0) return matching;
    return forced.map((grant) =>
      action(
        state,
        side,
        "trigger_ability",
        "Erzwungene Aktion ist nicht möglich",
        "card",
        [],
        {
          actionEconomyAbility: "forced_action_not_possible",
          cardId: grant.sourceCardInstanceId,
          sourceDefinitionId: grant.sourceDefinitionId,
          restrictedActionFamily: grant.restriction,
          ...(grant.revealToCorpOnly !== true && grant.targetCardInstanceId
            ? { targetCardInstanceId: grant.targetCardInstanceId }
            : {}),
          ...(grant.targetServerId
            ? { targetServerId: grant.targetServerId }
            : {}),
          ...(grant.dieRoll !== undefined ? { dieRoll: grant.dieRoll } : {}),
          createdAtStateVersion: grant.createdAtStateVersion,
          ...(grant.createdDuringTurnSerial !== undefined
            ? { createdDuringTurnSerial: grant.createdDuringTurnSerial }
            : {}),
          hiddenZoneBarrier: grant.revealToCorpOnly === true,
        },
      ),
    );
  }
  return [
    ...matching,
    ...actionsWithSourceBoundVariants.filter(
      (candidate) => candidate.type === "end_turn",
    ),
  ];
}

export function addFutureExtraActionGrant(
  state: GameState,
  input: {
    side: Side;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    remainingTurns: number;
    amountPerTurn: number;
    restriction?: RestrictedActionFamily;
  },
): void {
  const economy = ensureActionEconomy(state);
  economy.futureGrants = [
    ...(economy.futureGrants ?? []),
    {
      side: input.side,
      sourceCardInstanceId: input.sourceCardInstanceId,
      sourceDefinitionId: input.sourceDefinitionId,
      remainingTurns: input.remainingTurns,
      amountPerTurn: input.amountPerTurn,
      ...(input.restriction ? { restriction: input.restriction } : {}),
    },
  ];
}

export function applyFutureExtraActionGrantsAtTurnStart(
  state: GameState,
  side: Side,
  effects?: AutomaticEffectCollector,
): void {
  const future = state.actionEconomy?.futureGrants ?? [];
  for (const grant of future) {
    if (grant.side !== side || grant.remainingTurns <= 0) continue;
    const amount = Math.max(0, Math.floor(grant.amountPerTurn));
    if (amount <= 0) continue;
    if (side === "corp") state.corp.clicks += amount;
    else state.runner.clicks += amount;
    grant.remainingTurns -= 1;
    for (let i = 0; i < amount; i += 1) {
      if (grant.restriction) {
        addTurnBoundExtraActionGrant(state, {
          side,
          sourceCardInstanceId: grant.sourceCardInstanceId,
          sourceDefinitionId: grant.sourceDefinitionId,
          restriction: grant.restriction,
        });
        if (side === "corp") state.corp.clicks -= 1;
        else state.runner.clicks -= 1;
      }
    }
    effects?.push({
      effectId: `${side}.start.future_extra_action.${grant.sourceCardInstanceId}.${grant.remainingTurns}`,
      kind: "gain_actions",
      visibility: "public",
      side,
      amount,
      reason: "start_of_turn",
      sourceDefinitionId: grant.sourceDefinitionId,
      sourceTitle: publicCardTitle(grant.sourceDefinitionId),
    });
  }
  compactActionEconomy(state);
}

export function openCorpStartTurnRestrictedActionOffers(
  state: GameState,
  effects?: AutomaticEffectCollector,
): void {
  if (state.actionEconomy?.pendingOffer) return;
  const sources = state.corp.scoreArea
    .filter(
      (id) =>
        cardImplementationForDefinitionId(definitionFor(state, id).id)
          ?.scoredAgenda?.kind ===
        "corp_start_turn_random_restricted_optional_action",
    )
    .sort();
  if (sources.length) openNextCorpStartOffer(state, sources, effects);
}

function openNextCorpStartOffer(
  state: GameState,
  sources: CardInstanceId[],
  effects?: AutomaticEffectCollector,
): void {
  const [sourceId, ...remainingSourceIds] = sources;
  if (!sourceId || !state.corp.scoreArea.includes(sourceId))
    throw Error("corp_start_offer_source_missing");
  const definition = definitionFor(state, sourceId);
  const randomPurpose: RandomPurpose = [
    28,
    1,
    definition.id,
    state.stateVersion,
    sourceId,
  ];
  const dieRoll = rollDeterministicDie(state, randomPurpose);
  const restriction = restrictedActionFamilyForRandomActionRoll(dieRoll);
  ensureActionEconomy(state).pendingOffer = {
    side: "corp",
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: definition.id,
    restriction,
    optional: true,
    ...(remainingSourceIds.length ? { remainingSourceIds } : {}),
    dieRoll,
    randomPurpose: randomPurpose[0],
    createdAtStateVersion: state.stateVersion,
  };
  effects?.push({
    effectId: `corp.start.action_economy.offer.${sourceId}`,
    kind: "offer_restricted_action",
    visibility: "public",
    side: "corp",
    amount: 1,
    reason: "start_of_turn",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
    dieRoll,
    randomPurpose: randomPurpose[0],
    restrictedActionFamily: restriction,
    randomCounterAfter: state.randomCounter,
  });
}

function resolveExtraActionOffer(
  state: GameState,
  legalAction: LegalAction,
  accepted: boolean,
): void {
  const offer = state.actionEconomy?.pendingOffer;
  if (
    !offer ||
    offer.side !== legalAction.side ||
    offer.sourceCardInstanceId !== legalAction.payload?.cardId ||
    offer.sourceDefinitionId !== legalAction.payload.sourceDefinitionId ||
    offer.restriction !== legalAction.payload.restrictedActionFamily ||
    offer.dieRoll !== legalAction.payload.dieRoll ||
    !state.corp.scoreArea.includes(offer.sourceCardInstanceId)
  )
    throw Error("corp_start_offer_stale");
  delete state.actionEconomy!.pendingOffer;
  if (accepted) {
    addTurnBoundExtraActionGrant(state, {
      side: offer.side,
      sourceCardInstanceId: offer.sourceCardInstanceId,
      sourceDefinitionId: offer.sourceDefinitionId,
      restriction: offer.restriction,
      ...(offer.dieRoll !== undefined ? { dieRoll: offer.dieRoll } : {}),
      ...(offer.randomPurpose !== undefined
        ? { randomPurpose: offer.randomPurpose }
        : {}),
    });
  } else compactActionEconomy(state);
  legalAction.payload = {
    ...legalAction.payload,
    extraActionAccepted: accepted,
    ...(accepted
      ? { gainedActions: 1, corpClicksAfter: state.corp.clicks }
      : {}),
  };
  if (offer.remainingSourceIds?.length)
    openNextCorpStartOffer(
      state,
      offer.remainingSourceIds,
      (legalAction.resolvedEffects ??= []),
    );
}

export function acceptExtraActionOffer(
  state: GameState,
  legalAction: LegalAction,
): void {
  resolveExtraActionOffer(state, legalAction, true);
}

export function declineExtraActionOffer(
  state: GameState,
  legalAction: LegalAction,
): void {
  resolveExtraActionOffer(state, legalAction, false);
}

export function resolveForcedActionNotPossible(
  state: GameState,
  legalAction: LegalAction,
): void {
  const sourceId = String(legalAction.payload?.cardId ?? "") as CardInstanceId;
  const restriction = String(legalAction.payload?.restrictedActionFamily ?? "");
  const targetCardId = legalAction.payload?.targetCardInstanceId
    ? (String(legalAction.payload.targetCardInstanceId) as CardInstanceId)
    : undefined;
  const grants = state.actionEconomy?.grants ?? [];
  const grant = grants.find(
    (candidate) =>
      candidate.side === legalAction.side &&
      candidate.forced === true &&
      candidate.remaining > 0 &&
      candidate.sourceCardInstanceId === sourceId &&
      candidate.restriction === restriction &&
      isTurnBoundExtraActionGrantCurrent(state, candidate) &&
      (targetCardId === undefined ||
        candidate.targetCardInstanceId === targetCardId),
  );
  if (!grant)
    throw new Error("Es gibt keine passende erzwungene Aktion zum Auflösen.");
  if (
    grant.restriction === "play_or_install_card" &&
    (!grant.targetCardInstanceId ||
      !state.runner.grip.includes(grant.targetCardInstanceId))
  )
    throw new Error("Die erzwungene Zielkarte liegt nicht mehr auf der Hand.");
  // The resolution itself is free. Only the click added with this
  // forced grant expires, and it counts towards the turn's action ordinal.
  spendClick(state, grant.side);
  grant.remaining -= 1;
  compactActionEconomy(state);
  (legalAction.resolvedEffects ??= []).push({
    effectId: `forced-action-forgone:${state.stateVersion}:${sourceId}`,
    kind: "lose_actions",
    visibility: "public",
    side: grant.side,
    amount: 1,
    reason: "forced_action_not_possible",
    sourceDefinitionId: grant.sourceDefinitionId,
    sourceTitle: publicCardTitle(grant.sourceDefinitionId),
    restrictedActionFamily: grant.restriction,
  });
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    forcedActionResolvedAsNotPossible: true,
    restrictedActionFamily: grant.restriction,
    sourceDefinitionId: grant.sourceDefinitionId,
    targetCardKnownToRunnerOnly: grant.revealToCorpOnly === true,
  };
}

function publicCardTitle(definitionId: CardDefinitionId): string {
  return CARD_DEFINITIONS_BY_ID[definitionId]?.title ?? String(definitionId);
}
